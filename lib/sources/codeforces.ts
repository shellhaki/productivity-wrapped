import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJsonAnyStatus } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

const LABEL = 'Codeforces';

const envelope = <T extends z.ZodType>(result: T) =>
  z.union([z.object({ status: z.literal('OK'), result }), z.object({ status: z.literal('FAILED'), comment: z.string() })]);

const infoSchema = envelope(
  z.array(z.object({ handle: z.string(), rating: z.number().optional(), maxRating: z.number().optional(), rank: z.string().optional(), titlePhoto: z.string().optional() })),
);
const statusSchema = envelope(
  z.array(
    z.object({
      id: z.number(),
      contestId: z.number().optional(),
      creationTimeSeconds: z.number(),
      verdict: z.string().optional(),
      problem: z.object({ contestId: z.number().optional(), index: z.string(), name: z.string(), rating: z.number().optional() }),
    }),
  ),
);

async function info(handle: string) {
  const { data } = await fetchJsonAnyStatus(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`, infoSchema, { label: LABEL });
  if (data.status === 'FAILED') {
    if (/not found/i.test(data.comment)) return null;
    if (/limit/i.test(data.comment)) throw new SourceError('rate_limited', 'Codeforces rate limit hit. Try again in a minute.');
    throw new SourceError('unavailable', 'Codeforces could not answer right now.');
  }
  return data.result[0] ?? null;
}

export const codeforces: SourceAdapter = {
  id: 'codeforces',
  label: 'Codeforces',
  world: 'puzzles',
  noun: 'Codeforces user',
  handlePattern: /^[A-Za-z0-9_.-]{3,24}$/,
  normalize: (h) => h.trim(),
  profileUrl: (h) => `https://codeforces.com/profile/${h}`,

  async find(handle): Promise<Profile | null> {
    const u = await info(handle);
    if (!u) return null;
    return { source: 'codeforces', handle: u.handle, url: `https://codeforces.com/profile/${u.handle}`, summary: u.rating ? `rated ${u.rating}${u.rank ? ` (${u.rank})` : ''}` : 'unrated' };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const u = await info(handle);
    if (!u) throw new SourceError('not_found', `No Codeforces user called ${handle}.`);
    const { data } = await fetchJsonAnyStatus(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(u.handle)}`, statusSchema, { label: LABEL, timeoutMs: 20_000 });
    if (data.status === 'FAILED') throw new SourceError('unavailable', 'Codeforces could not answer right now.');
    const fromS = from.getTime() / 1000;
    const toS = to.getTime() / 1000;
    const solvedBefore = new Set<string>();
    const firstSolve = new Map<string, (typeof data.result)[number]>();
    for (const s of data.result) {
      if (s.verdict !== 'OK') continue;
      const key = `${s.problem.contestId ?? 'x'}-${s.problem.index}`;
      if (s.creationTimeSeconds < fromS) solvedBefore.add(key);
      else if (s.creationTimeSeconds <= toS) {
        const prev = firstSolve.get(key);
        if (!prev || s.creationTimeSeconds < prev.creationTimeSeconds) firstSolve.set(key, s);
      }
    }
    const acts: Activity[] = [];
    for (const [key, s] of firstSolve) {
      if (solvedBefore.has(key)) continue;
      const contest = s.contestId ?? s.problem.contestId;
      acts.push({
        source: 'codeforces', type: 'solve', at: new Date(s.creationTimeSeconds * 1000).toISOString(), title: s.problem.name,
        url: contest ? `https://codeforces.com/contest/${contest}/submission/${s.id}` : `https://codeforces.com/profile/${u.handle}`,
        count: 1, metrics: s.problem.rating ? { rating: s.problem.rating } : undefined,
      });
    }
    return { activities: acts, coverage: 'full', totals: { rating: u.rating ?? 0, maxRating: u.maxRating ?? 0 } };
  },
};
