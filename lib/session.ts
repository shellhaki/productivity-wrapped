import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const NAME = 'pw_session';

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET must be set to a random string of 16+ characters');
  return s;
}

export function signSession(id: string, key = secret()): string {
  return `${id}.${createHmac('sha256', key).update(id).digest('base64url')}`;
}

export function verifySession(value: string | undefined, key = secret()): string | null {
  if (!value) return null;
  const dot = value.lastIndexOf('.');
  if (dot <= 0) return null;
  const id = value.slice(0, dot);
  const expected = Buffer.from(signSession(id, key));
  const got = Buffer.from(value);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  return id;
}

/** The browser's session id, or null. Read-only: safe anywhere on the server. */
export async function getSession(): Promise<string | null> {
  return verifySession((await cookies()).get(NAME)?.value);
}

/** Session id, creating the signed cookie when missing. Route handlers only. */
export async function ensureSession(): Promise<string> {
  const jar = await cookies();
  const existing = verifySession(jar.get(NAME)?.value);
  if (existing) return existing;
  const id = randomBytes(18).toString('base64url');
  jar.set(NAME, signSession(id), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}
