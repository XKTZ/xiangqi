import { type ClientMsgInput, PING, ServerMsg } from '@xq/protocol';

export type SocketStatus = 'connecting' | 'open' | 'reconnecting';

interface Handlers {
  onMessage(msg: ServerMsg): void;
  onStatus(status: SocketStatus): void;
}

/** 一个房间页面 = 一条 WebSocket。断线自动重连，重连后服务器会推完整快照。 */
export class RoomSocket {
  private ws: WebSocket | null = null;
  private closed = false;
  private attempts = 0;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly code: string,
    private readonly handlers: Handlers,
  ) {
    this.connect();
  }

  send(msg: ClientMsgInput): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  close(): void {
    this.closed = true;
    clearInterval(this.heartbeat);
    clearTimeout(this.retryTimer);
    this.ws?.close();
  }

  private connect(): void {
    this.handlers.onStatus(this.attempts === 0 ? 'connecting' : 'reconnecting');
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${location.host}/api/rooms/${this.code}/ws`);
    this.ws = ws;
    ws.addEventListener('open', () => {
      this.attempts = 0;
      this.handlers.onStatus('open');
      this.heartbeat = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(PING), 25_000);
    });
    ws.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      let json: unknown;
      try {
        json = JSON.parse(event.data);
      } catch {
        return;
      }
      const parsed = ServerMsg.safeParse(json);
      if (parsed.success) this.handlers.onMessage(parsed.data);
    });
    ws.addEventListener('close', () => {
      clearInterval(this.heartbeat);
      if (this.closed) return;
      this.attempts++;
      this.handlers.onStatus('reconnecting');
      this.retryTimer = setTimeout(() => this.connect(), Math.min(1000 * 2 ** (this.attempts - 1), 10_000));
    });
  }
}
