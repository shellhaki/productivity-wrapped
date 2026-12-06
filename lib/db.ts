import { Client, Pool, type QueryResultRow } from 'pg';

type Q = <R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) => Promise<R[]>;

/**
 * Cloudflare Workers forbid reusing a socket opened by another request, so there each query
 * (or transaction) opens and closes its own connection. With Hyperdrive in front, that is cheap.
 * Everywhere else (Vercel, local) one pool per process is reused.
 */
const onWorkers = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

async function connectionString(): Promise<string> {
  if (onWorkers) {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const env = (await getCloudflareContext({ async: true })).env as { HYPERDRIVE?: { connectionString: string } };
    if (env.HYPERDRIVE?.connectionString) return env.HYPERDRIVE.connectionString;
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return url;
}

const g = globalThis as unknown as { __pwPool?: Pool };

async function pool(): Promise<Pool> {
  // Bounded so one stalled upstream never wedges the process: with 6 sources
  // loading in parallel, an unbounded wait looks like "loading forever".
  if (!g.__pwPool) g.__pwPool = new Pool({ connectionString: await connectionString(), max: 10, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000, statement_timeout: 20_000 });
  return g.__pwPool;
}

async function withClient<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: await connectionString(), connectionTimeoutMillis: 8_000, statement_timeout: 20_000 });
  // The Workers socket reports a late "socket has been closed" after end(); without a listener
  // that becomes an unhandled rejection. Errors during queries still reject the query itself.
  let ending = false;
  client.on('error', (e) => {
    if (!ending) console.error('postgres connection error:', e.message);
  });
  await client.connect();
  try {
    return await fn(async (text, params = []) => (await client.query(text, params)).rows);
  } finally {
    ending = true;
    await client.end().catch(() => {});
  }
}

/** DNS blips (notably the Neon pooler endpoint from some networks) fail the whole
 *  request. A DNS failure means no query was sent, so one retry is always safe. */
export function isDnsError(e: unknown): boolean {
  return !!e && typeof e === 'object' && 'code' in e && ((e as { code?: unknown }).code === 'ENOTFOUND' || (e as { code?: unknown }).code === 'EAI_AGAIN');
}

/** Dropped connections mid-query (Neon pooler timeouts, restarts). Unlike a DNS
 *  failure the query may have reached the server, so these are only safe to
 *  retry for read-only statements — never for writes. Statement timeouts are
 *  deliberately excluded: the query ran, it was just slow. */
export function isTransientDbError(e: unknown): boolean {
  if (isDnsError(e)) return true;
  if (!e || typeof e !== 'object') return false;
  const code = 'code' in e ? (e as { code?: unknown }).code : undefined;
  if (code === 'ECONNRESET' || code === 'ETIMEDOUT' || code === 'EPIPE') return true;
  const msg = e instanceof Error ? e.message : '';
  return /connection terminated/i.test(msg);
}

export async function withDnsRetry<T>(fn: () => Promise<T>, delayMs = 800): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!isDnsError(e)) throw e;
    await new Promise((r) => setTimeout(r, delayMs));
    return fn();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One retry for transient failures. DNS failures are always retried (nothing
 *  was sent); dropped connections only when `readOnly` — retrying a write
 *  could apply it twice. */
export async function withDbRetry<T>(fn: () => Promise<T>, readOnly: boolean, delayMs = 800): Promise<T> {
  try {
    return await withDnsRetry(fn, delayMs);
  } catch (e) {
    if (!readOnly || isDnsError(e) || !isTransientDbError(e)) throw e;
    await sleep(delayMs);
    return withDnsRetry(fn, delayMs);
  }
}

/** Parameterised query. Never build SQL from input. */
export async function sql<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  const readOnly = /^\s*(select|with)\b/i.test(text);
  return withDbRetry(async () => {
    if (onWorkers) return withClient((q) => q<T>(text, params));
    return (await (await pool()).query<T>(text, params)).rows;
  }, readOnly);
}

export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const run = async (q: Q) => {
    await q('begin');
    try {
      const out = await fn(q);
      await q('commit');
      return out;
    } catch (e) {
      await q('rollback');
      throw e;
    }
  };
  if (onWorkers) return withClient(run);
  const client = await (await pool()).connect();
  try {
    return await run(async (text, params = []) => (await client.query(text, params)).rows);
  } finally {
    client.release();
  }
}
