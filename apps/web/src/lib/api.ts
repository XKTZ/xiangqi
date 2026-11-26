import { ApiError, type ErrorCode, GamesPage, type GamesQueryInput, type LoginBody, Me, PlayerList, RoomList } from '@xq/protocol';
import { z } from 'zod';

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
  ) {
    super(code);
  }
}

/** 所有响应都用 protocol 里同一份 zod schema 校验，前后端类型同源。 */
async function request<S extends z.ZodType>(schema: S, path: string, init: RequestInit = {}): Promise<z.infer<S>> {
  const res = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...init.headers },
  });
  if (!res.ok) {
    const body = ApiError.safeParse(await res.json().catch(() => null));
    throw new ApiFailure(res.status, body.success ? body.data.code : 'SERVER_ERROR');
  }
  return schema.parse(res.status === 204 ? undefined : await res.json());
}

export const api = {
  me: () => request(Me, '/api/auth/me'),
  login: (body: LoginBody) => request(Me, '/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request(z.undefined(), '/api/auth/logout', { method: 'POST' }),
  rooms: () => request(RoomList, '/api/rooms'),
  players: () => request(PlayerList, '/api/players'),
  games(query: GamesQueryInput) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params.set(key, String(value));
    return request(GamesPage, `/api/games?${params}`);
  },
};
