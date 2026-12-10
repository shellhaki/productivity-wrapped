import { randomBytes } from 'node:crypto';
import { buildResult, RESULT_VERSION, type WrapResult } from './build';
import { sql } from './db';
import { fetchSource } from './run';
import { YEAR, yearRange } from './range';
import type { FetchResult, SourceId, SourceRecord } from './types';

export type Handles = Partial<Record<SourceId, string>>;
export type WrapStats = { sources?: Partial<Record<SourceId, SourceRecord>>; prev?: Partial<Record<SourceId, FetchResult | null>>; result?: WrapResult };
export type WrapRow = {
  id: string;
  session: string;
  handles: Handles;
  tz: string;
  stats: WrapStats | null;
  score: number | null;
  claimed: boolean;
  public: boolean;
  created_at: string;
  expires_at: string | null;
};

const TTL_HOURS = 24;

export function newId(bytes = 9): string {
  return randomBytes(bytes).toString('base64url');
}

export async function createWrap(session: string, handles: Handles, tz: string): Promise<string> {
  const id = newId();
  await sql(`insert into wraps(id, session, handles, tz, stats, expires_at) values ($1, $2, $3, $4, '{}'::jsonb, now() + make_interval(hours => $5))`, [
    id, session, JSON.stringify(handles), tz, TTL_HOURS,
  ]);
  return id;
}

/** The wrap, unless it is unclaimed and past its 24 hours. */
export async function getWrap(id: string): Promise<WrapRow | null> {
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(id)) return null;
  const rows = await sql<WrapRow>(`select * from wraps where id = $1 and (claimed or expires_at > now())`, [id]);
  return rows[0] ?? null;
}

export function isOwner(w: WrapRow, session: string | null): boolean {
  return !!session && w.session === session;
}

/** Owners always; anyone else only once it is claimed and published. */
export function canView(w: WrapRow, session: string | null): boolean {
  return isOwner(w, session) || (w.claimed && w.public);
}

/** Atomic per-source write: parallel fetches never overwrite each other. Drops the built result. */
export async function setSource(id: string, source: SourceId, record: SourceRecord, prev?: FetchResult | null): Promise<void> {
  await sql(
    `update wraps set stats = jsonb_set(coalesce(stats, '{}'::jsonb) - 'result', '{sources}',
       coalesce(stats->'sources', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb))
     where id = $1`,
    [id, source, JSON.stringify(record)],
  );
  if (prev !== undefined) {
    await sql(
      `update wraps set stats = jsonb_set(coalesce(stats, '{}'::jsonb) - 'result', '{prev}',
         coalesce(stats->'prev', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb))
        where id = $1`,
      [id, source, JSON.stringify(prev)],
    );
  }
}

export async function dropResult(id: string): Promise<void> {
  await sql(`update wraps set stats = coalesce(stats, '{}'::jsonb) - 'result' where id = $1`, [id]);
}

export function progress(w: WrapRow): Partial<Record<SourceId, SourceRecord['status']>> {
  const out: Partial<Record<SourceId, SourceRecord['status']>> = {};
  for (const s of Object.keys(w.handles) as SourceId[]) out[s] = w.stats?.sources?.[s]?.status ?? 'pending';
  return out;
}

export function displayName(handles: Handles): string {
  return handles.github ?? handles.dev ?? Object.values(handles)[0] ?? 'you';
}

/** Build (or reuse) the result once every source has settled. Null while any is pending. */
export async function ensureResult(w: WrapRow): Promise<WrapResult | null> {
  const p = progress(w);
  if (Object.values(p).some((s) => s === 'pending')) return null;
  const cached = w.stats?.result;
  if (cached && cached.version === RESULT_VERSION) return cached;
  const results: Parameters<typeof buildResult>[0]['results'] = {};
  for (const s of Object.keys(w.handles) as SourceId[]) {
    const r = w.stats?.sources?.[s];
    if (r?.status === 'ok' && r.result) results[s] = r.result;
  }
  // Previous-year pass for year-over-year deltas: prefer the per-source 2025
  // records stored by POST /source (progress-visible, cached 6h). Backfill any
  // missing year in place — slow once per cache window, then cached.
  const prevResults: Parameters<typeof buildResult>[0]['prevResults'] = {};
  const missing = (Object.keys(w.handles) as SourceId[]).filter((s) => w.handles[s] && !(w.stats?.prev && s in w.stats.prev));
  if (missing.length) {
    const filled = await Promise.all(
      missing.map(async (s) => {
        const r = await fetchSource(s, w.handles[s]!, new Date(), YEAR - 1);
        return [s, r.status === 'ok' && r.result ? r.result : null] as const;
      }),
    );
    for (const [s, r] of filled) if (r) prevResults[s] = r;
  }
  for (const s of Object.keys(w.handles) as SourceId[]) {
    const pr = w.stats?.prev?.[s];
    if (pr) prevResults[s] = pr;
  }
  const result = await buildResult({ name: displayName(w.handles), tz: w.tz, results, prevResults, to: yearRange().to, handles: w.handles, twin: w.claimed });
  const score = result.score.kind === 'score' ? result.score.score : null;
  // Only store if the sources did not change while we were building.
  await sql(
    `update wraps set stats = jsonb_set(stats, '{result}', $2::jsonb), score = $3 where id = $1 and stats->'sources' = $4::jsonb`,
    [w.id, JSON.stringify(result), score, JSON.stringify(w.stats?.sources ?? {})],
  );
  return result;
}

/** What a viewer may see. Owners get everything; the public gets the published view. */
export function publicView(w: WrapRow, owner: boolean, result: WrapResult | null) {
  return {
    id: w.id,
    owner,
    claimed: w.claimed,
    public: w.public,
    tz: owner ? w.tz : undefined,
    handles: w.handles,
    expiresAt: w.claimed ? null : w.expires_at,
    progress: progress(w),
    messages: Object.fromEntries(
      (Object.keys(w.handles) as SourceId[]).map((s) => [s, w.stats?.sources?.[s]?.message ?? w.stats?.sources?.[s]?.result?.note ?? null]),
    ),
    result,
  };
}
