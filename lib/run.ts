import { sql } from './db';
import { SourceError } from './errors';
import { fullYearRange, yearRange, widen, YEAR } from './range';
import { ADAPTERS } from './sources';
import type { FetchResult, Profile, SourceId, SourceRecord } from './types';

const TTL_HOURS = 6;

async function cacheGet<T>(key: string): Promise<T | undefined> {
  const rows = await sql<{ payload: T }>(`select payload from source_cache where key = $1 and fetched_at > now() - make_interval(hours => $2)`, [key, TTL_HOURS]);
  return rows[0]?.payload;
}
async function cachePut(key: string, payload: unknown) {
  await sql(
    `insert into source_cache(key, payload, fetched_at) values ($1, $2, now())
     on conflict (key) do update set payload = excluded.payload, fetched_at = now()`,
    [key, JSON.stringify(payload)],
  );
}

export async function isBlocked(source: SourceId, handle: string): Promise<boolean> {
  const rows = await sql(`select 1 from blocked where source = $1 and handle = $2`, [source, handle.toLowerCase()]);
  return rows.length > 0;
}

function asRecord(e: unknown): SourceRecord {
  if (e instanceof SourceError) return { status: e.kind, message: e.message };
  console.error('source failure', e instanceof Error ? e.message : 'unknown');
  return { status: 'unavailable', message: 'This source failed unexpectedly. Try again later.' };
}

export type LookupOutcome = { status: 'found'; profile: Profile } | { status: 'not_found'; message: string } | { status: 'error'; kind: string; message: string };

export async function lookup(source: SourceId, handle: string): Promise<LookupOutcome> {
  const key = `find:${source}:${handle.toLowerCase()}`;
  const hit = await cacheGet<{ profile: Profile | null }>(key);
  const notFound = (): LookupOutcome => ({ status: 'not_found', message: `No ${ADAPTERS[source].noun} called ${handle}.` });
  if (hit) return hit.profile ? { status: 'found', profile: hit.profile } : notFound();
  try {
    const profile = await ADAPTERS[source].find(handle);
    await cachePut(key, { profile });
    return profile ? { status: 'found', profile } : notFound();
  } catch (e) {
    const r = asRecord(e);
    return { status: 'error', kind: r.status, message: r.message ?? '' };
  }
}

/** One source's year, from the 6-hour cache or the source itself. Never throws. */
export async function fetchSource(source: SourceId, handle: string, now = new Date(), year = YEAR): Promise<SourceRecord> {
  const key = `year:${year}:${source}:${handle.toLowerCase()}`;
  const hit = await cacheGet<{ result: FetchResult; fetchedAt: string }>(key);
  if (hit) return { status: 'ok', result: hit.result, fetchedAt: hit.fetchedAt };
  const { from, to } = year === YEAR ? yearRange(now) : fullYearRange(year);
  // GitHub's calendar works in whole days, so it gets the exact year; timestamped sources get slack.
  const range = source === 'github' ? { from, to } : widen(from, to);
  try {
    const result = await ADAPTERS[source].fetchYear(handle, range.from, range.to);
    const fetchedAt = now.toISOString();
    await cachePut(key, { result, fetchedAt });
    return { status: 'ok', result, fetchedAt };
  } catch (e) {
    return asRecord(e);
  }
}
