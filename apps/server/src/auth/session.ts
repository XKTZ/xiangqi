import { Username } from '@xq/protocol';
import { z } from 'zod';

export const SESSION_COOKIE = 'xq_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const SessionPayload = z.object({ name: Username, exp: z.int() });
const encoder = new TextEncoder();

const toBase64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

function fromBase64url(text: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

const keys = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret);
  if (!key) {
    key = crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    keys.set(secret, key);
  }
  return key;
}

/** token = base64url(JSON payload) + "." + base64url(HMAC-SHA256)。服务端不存任何会话。 */
export async function signSession(name: string, secret: string, now: number): Promise<string> {
  const payload = toBase64url(encoder.encode(JSON.stringify({ name, exp: now + SESSION_TTL_MS })));
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(payload));
  return `${payload}.${toBase64url(new Uint8Array(signature))}`;
}

export async function verifySession(token: string, secret: string, now: number): Promise<string | null> {
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  const sigBytes = fromBase64url(signature);
  const payloadBytes = fromBase64url(payload);
  if (!sigBytes || !payloadBytes) return null;
  const valid = await crypto.subtle.verify('HMAC', await hmacKey(secret), sigBytes, encoder.encode(payload));
  if (!valid) return null;
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(payloadBytes));
  } catch {
    return null;
  }
  const parsed = SessionPayload.safeParse(json);
  if (!parsed.success || parsed.data.exp < now) return null;
  return parsed.data.name;
}

/** 常量时间比较口令（先各自哈希成等长再比）。 */
export async function passwordMatches(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(given)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}
