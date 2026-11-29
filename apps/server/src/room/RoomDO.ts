import { DurableObject } from 'cloudflare:workers';
import { newClock, newGame, outcomeOf } from '@xq/engine';
import {
  type ArchiveItem,
  ArchiveQueue,
  ClientMsg,
  type ErrorCode,
  PING,
  PONG,
  RoomSnapshot,
  type ServerMsg,
  Username,
} from '@xq/protocol';
import { z } from 'zod';
import { upsertGameStatement, upsertRoomStatement } from '../db/queries.ts';
import { configOf, type Env } from '../env.ts';
import { ROOM_HEADER, USER_HEADER } from '../routes/rooms.ts';
import { reduce } from './reducer.ts';
import { archiveOf, fromSnapshot, initialState, type RoomState, roomStatus, toSnapshot, toView } from './state.ts';

const FLUSH_DELAY_MS = 30_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ROOM_KEY = 'room';
const QUEUE_KEY = 'archiveQueue';

const Attachment = z.object({ name: Username });

/**
 * 一个房间号 = 一个 RoomDO。它是该房间对局的唯一权威：
 * 串行处理所有 WebSocket 消息 → reducer → 写 DO 存储 → 广播快照。
 * D1 只在 alarm 里写（房间快照 + 历史对局队列），下棋路径不碰 D1。
 */
export class RoomDO extends DurableObject<Env> {
  private state: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 心跳由运行时直接回复，不唤醒 DO
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    void ctx.blockConcurrencyWhile(async () => {
      const snap = RoomSnapshot.safeParse(await ctx.storage.get(ROOM_KEY));
      this.state = snap.success ? fromSnapshot(snap.data) : null;
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const user = request.headers.get(USER_HEADER);
    const room = request.headers.get(ROOM_HEADER);
    if (!user || !room || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('expected websocket', { status: 400 });
    }
    if (!this.state) await this.commit(initialState(room, crypto.randomUUID(), Date.now()), [], false);

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ name: user } satisfies z.infer<typeof Attachment>);
    this.broadcastSnapshot();
    await this.scheduleFlush();
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const name = this.nameOf(ws);
    const state = this.state;
    if (!name || !state) return this.sendError(ws, 'SERVER_ERROR');
    if (typeof message !== 'string') return this.sendError(ws, 'BAD_MESSAGE');
    let json: unknown;
    try {
      json = JSON.parse(message);
    } catch {
      return this.sendError(ws, 'BAD_MESSAGE');
    }
    const parsed = ClientMsg.safeParse(json);
    if (!parsed.success) return this.sendError(ws, 'BAD_MESSAGE');

    const result = reduce(state, parsed.data, {
      actor: name,
      online: this.onlineNames(),
      now: Date.now(),
      newId: () => crypto.randomUUID(),
    });
    if (!result.ok) return this.sendError(ws, result.error);
    if (result.state !== state || result.archive.length > 0) await this.commit(result.state, result.archive);
    for (const notice of result.notices) this.broadcast({ t: 'notice', notice });
    this.broadcastSnapshot();
  }

  override async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // 已经关闭
    }
    await this.onDisconnect(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.onDisconnect(ws);
  }

  override async alarm(): Promise<void> {
    let state = this.state;
    if (!state) return;
    const now = Date.now();
    const idleMs = configOf(this.env).IDLE_DAYS * DAY_MS;

    // 闲置归档：未下完的局闲置太久 → 记入历史对局，房间重置
    if (idleMs > 0 && state.game.moves.length > 0 && !outcomeOf(state.game) && now - state.lastActivity >= idleMs) {
      const item = archiveOf(state, now, 'idle');
      const clock = state.clock ? newClock(state.clock.control) : null;
      state = {
        ...state,
        gameId: crypto.randomUUID(),
        game: newGame(),
        seats: { red: null, black: null },
        pending: null,
        clock,
        startedAt: now,
      };
      await this.commit(state, item ? [item] : []);
      this.broadcastSnapshot();
    }

    await this.flush(state, now);

    // 下一次唤醒：若期间没有新的变更安排了刷写，就为闲置归档定时
    if ((await this.ctx.storage.getAlarm()) === null && idleMs > 0 && state.game.moves.length > 0 && !outcomeOf(state.game)) {
      await this.ctx.storage.setAlarm(state.lastActivity + idleMs);
    }
  }

  // ---------------------------------------------------------------------------

  private async onDisconnect(ws: WebSocket): Promise<void> {
    const state = this.state;
    const name = this.nameOf(ws);
    if (!state || !name) return;
    const stillHere = this.onlineNames(ws).has(name);
    // 发起请求的人彻底离开了：请求作废
    if (!stillHere && state.pending?.by === name) await this.commit({ ...state, pending: null }, []);
    this.broadcastSnapshot(ws);
    await this.scheduleFlush();
  }

  /** 写入 DO 存储（先落盘，output gate 保证之后才会发出广播）并安排刷写 D1。 */
  private async commit(next: RoomState, archive: readonly ArchiveItem[], bump = true): Promise<void> {
    const state: RoomState = bump ? { ...next, version: next.version + 1, lastActivity: Date.now() } : next;
    this.state = state;
    await this.ctx.storage.put(ROOM_KEY, toSnapshot(state));
    if (archive.length > 0) {
      const queue = ArchiveQueue.parse((await this.ctx.storage.get(QUEUE_KEY)) ?? []);
      const ids = new Set(archive.map((a) => a.id));
      await this.ctx.storage.put(QUEUE_KEY, [...queue.filter((a) => !ids.has(a.id)), ...archive]);
    }
    await this.scheduleFlush();
  }

  private async scheduleFlush(): Promise<void> {
    const soon = Date.now() + FLUSH_DELAY_MS;
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current > soon) await this.ctx.storage.setAlarm(soon);
  }

  /** 把房间快照与归档队列写入 D1。失败会抛出，alarm 由运行时自动重试，队列不丢。 */
  private async flush(state: RoomState, now: number): Promise<void> {
    const queue = ArchiveQueue.parse((await this.ctx.storage.get(QUEUE_KEY)) ?? []);
    await this.env.DB.batch([
      upsertRoomStatement(this.env.DB, {
        code: state.code,
        gameId: state.gameId,
        gameCode: toSnapshot(state).game,
        red: state.seats.red,
        black: state.seats.black,
        status: roomStatus(state),
        plies: state.game.head,
        online: this.onlineNames().size,
        updatedAt: now,
      }),
      ...queue.map((item) => upsertGameStatement(this.env.DB, item)),
    ]);
    if (queue.length === 0) return;
    // 刷写期间可能又有新项目入队：只移除已写入的那些
    const flushed = new Set(queue.map((a) => `${a.id}:${a.endedAt}`));
    const remaining = ArchiveQueue.parse((await this.ctx.storage.get(QUEUE_KEY)) ?? []).filter((a) => !flushed.has(`${a.id}:${a.endedAt}`));
    if (remaining.length > 0) await this.ctx.storage.put(QUEUE_KEY, remaining);
    else await this.ctx.storage.delete(QUEUE_KEY);
  }

  private nameOf(ws: WebSocket): string | null {
    const parsed = Attachment.safeParse(ws.deserializeAttachment());
    return parsed.success ? parsed.data.name : null;
  }

  private sockets(exclude?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => ws !== exclude && ws.readyState === WebSocket.OPEN);
  }

  private onlineNames(exclude?: WebSocket): Set<string> {
    const names = new Set<string>();
    for (const ws of this.sockets(exclude)) {
      const name = this.nameOf(ws);
      if (name) names.add(name);
    }
    return names;
  }

  private broadcast(msg: ServerMsg, exclude?: WebSocket): void {
    const data = JSON.stringify(msg);
    for (const ws of this.sockets(exclude)) {
      try {
        ws.send(data);
      } catch {
        // 连接已断开，忽略
      }
    }
  }

  private broadcastSnapshot(exclude?: WebSocket): void {
    if (this.state) this.broadcast({ t: 'snapshot', room: toView(this.state, this.onlineNames(exclude), Date.now()) }, exclude);
  }

  private sendError(ws: WebSocket, code: ErrorCode): void {
    ws.send(JSON.stringify({ t: 'error', code } satisfies ServerMsg));
  }
}
