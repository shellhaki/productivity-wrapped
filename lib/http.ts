import type { z } from 'zod';
import { SourceError } from './errors';

type Options = {
  label: string;
  init?: RequestInit;
  timeoutMs?: number;
  /** Return null on 404 instead of throwing. */
  allow404?: boolean;
};

const UA = 'productivity-wrapped/1.0 (+public data only)';

async function request(url: string, { label, init, timeoutMs = 12_000 }: Options): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { 'user-agent': UA, ...(init?.headers ?? {}) },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
  } catch {
    throw new SourceError('unavailable', `${label} is not answering right now.`);
  }
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
    throw new SourceError('rate_limited', `${label} rate limit hit. Try again in a few minutes.`);
  }
  return res;
}

export async function fetchJson<T>(url: string, schema: z.ZodType<T>, opts: Options): Promise<T | null> {
  const res = await request(url, opts);
  if (res.status === 404 && opts.allow404) return null;
  if (!res.ok) throw new SourceError('unavailable', `${opts.label} answered with an error (${res.status}).`);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new SourceError('unavailable', `${opts.label} sent a response we could not read.`);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new SourceError('unavailable', `${opts.label} changed its response format.`);
  return parsed.data;
}

/** Like fetchJson but parses JSON whatever the status (APIs that put errors in a JSON body). */
export async function fetchJsonAnyStatus<T>(url: string, schema: z.ZodType<T>, opts: Options): Promise<{ status: number; data: T }> {
  const res = await request(url, opts);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new SourceError('unavailable', `${opts.label} answered with an error (${res.status}).`);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new SourceError('unavailable', `${opts.label} changed its response format.`);
  return { status: res.status, data: parsed.data };
}

export async function fetchText(url: string, opts: Options): Promise<string | null> {
  const res = await request(url, opts);
  if (res.status === 404 && opts.allow404) return null;
  if (!res.ok) throw new SourceError('unavailable', `${opts.label} answered with an error (${res.status}).`);
  return res.text();
}

/** Run tasks with at most `limit` in flight. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Serialise calls per key with a minimum gap: a polite queue for rate-limited hosts. */
const queues = new Map<string, Promise<unknown>>();
export function queued<T>(key: string, gapMs: number, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const settle = run.then(
    () => new Promise((r) => setTimeout(r, gapMs)),
    () => new Promise((r) => setTimeout(r, gapMs)),
  );
  queues.set(key, settle);
  return run;
}
