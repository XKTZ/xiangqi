import { z } from 'zod';
import { ErrorCode, GameCode, Iccs, Side, TimeControl, Username } from './primitives.ts';
import { RequestKind, RoomView } from './room.ts';

// ---------------- C → S ----------------

const Req = z.literal('request');
export const RequestMsg = z.discriminatedUnion('kind', [
  z.object({ t: Req, kind: z.literal(['undo', 'redo']), plies: z.int().min(1).max(20).default(1) }),
  z.object({ t: Req, kind: z.literal(['swap', 'draw']) }),
  /** 载入新局时一并选定计时；null = 不限时。 */
  z.object({ t: Req, kind: z.literal('load'), code: GameCode, timeControl: TimeControl.nullable().default(null) }),
]);

export const ClientMsg = z.discriminatedUnion('t', [
  z.object({ t: z.literal('sit'), side: Side }),
  z.object({ t: z.literal('stand') }),
  /** atPly = 发送方看到的 head，防止重复或过期提交。 */
  z.object({ t: z.literal('move'), move: Iccs, atPly: z.int().nonnegative() }),
  RequestMsg,
  z.object({ t: z.literal('respond'), id: z.string(), accept: z.boolean() }),
  z.object({ t: z.literal('cancel'), id: z.string() }),
  z.object({ t: z.literal('resign') }),
  /** 任何人看到行棋方时间归零时发送；服务器用自己的时间核对后判超时负。 */
  z.object({ t: z.literal('flag') }),
]);
export type ClientMsg = z.infer<typeof ClientMsg>;
export type ClientMsgInput = z.input<typeof ClientMsg>;

/** 心跳：由 DO 的 auto-response 直接回复，不唤醒 DO。 */
export const PING = '{"t":"ping"}';
export const PONG = '{"t":"pong"}';

// ---------------- S → C ----------------

export const Notice = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal(['accepted', 'declined', 'cancelled']), request: RequestKind, by: Username }),
  z.object({ kind: z.literal('resigned'), by: Username }),
]);
export type Notice = z.infer<typeof Notice>;

export const ServerMsg = z.discriminatedUnion('t', [
  z.object({ t: z.literal('snapshot'), room: RoomView }),
  z.object({ t: z.literal('notice'), notice: Notice }),
  z.object({ t: z.literal('error'), code: ErrorCode }),
  z.object({ t: z.literal('pong') }),
]);
export type ServerMsg = z.infer<typeof ServerMsg>;
