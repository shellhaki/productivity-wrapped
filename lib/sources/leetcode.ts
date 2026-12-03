import { z } from 'zod';
import { fetchJson } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

// Unofficial API: only used when ENABLE_LEETCODE=1, and every failure is silent.
const LABEL = 'LeetCode';

export function leetcodeEnabled(): boolean {
  return process.env.ENABLE_LEETCODE === '1';
}

const schema = z.object({
  data: z.object({
    matchedUser: z.object({ username: z.string(), submitStatsGlobal: z.object({ acSubmissionNum: z.array(z.object({ difficulty: z.string(), count: z.number() })) }) }).nullable(),
    recentAcSubmissionList: z.array(z.object({ title: z.string(), titleSlug: z.string(), timestamp: z.string() })).nullable().optional(),
  }),
});

async function query(handle: string) {
  return fetchJson('https://leetcode.com/graphql', schema, {
    label: LABEL,
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json', referer: 'https://leetcode.com' },
      body: JSON.stringify({
        query: 'query($u:String!){matchedUser(username:$u){username submitStatsGlobal{acSubmissionNum{difficulty count}}} recentAcSubmissionList(username:$u,limit:50){title titleSlug timestamp}}',
        variables: { u: handle },
      }),
    },
  });
}

export const leetcode: SourceAdapter = {
  id: 'leetcode',
  label: 'LeetCode',
  world: 'puzzles',
  noun: 'LeetCode user',
  handlePattern: /^[A-Za-z0-9_-]{1,30}$/,
  normalize: (h) => h.trim(),
  profileUrl: (h) => `https://leetcode.com/u/${h}`,

  async find(handle): Promise<Profile | null> {
    if (!leetcodeEnabled()) return null;
    try {
      const d = await query(handle);
      const u = d?.data.matchedUser;
      if (!u) return null;
      const all = u.submitStatsGlobal.acSubmissionNum.find((x) => x.difficulty === 'All')?.count ?? 0;
      return { source: 'leetcode', handle: u.username, url: `https://leetcode.com/u/${u.username}`, summary: `${all} problems solved all-time` };
    } catch {
      return null;
    }
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const empty: FetchResult = { activities: [], coverage: 'partial', note: 'LeetCode data was not available.' };
    if (!leetcodeEnabled()) return empty;
    try {
      const d = await query(handle);
      const seen = new Set<string>();
      const acts: Activity[] = [];
      for (const s of d?.data.recentAcSubmissionList ?? []) {
        const at = new Date(Number(s.timestamp) * 1000);
        if (Number.isNaN(at.getTime()) || at < from || at > to || seen.has(s.titleSlug)) continue;
        seen.add(s.titleSlug);
        acts.push({ source: 'leetcode', type: 'solve', at: at.toISOString(), title: s.title, url: `https://leetcode.com/problems/${s.titleSlug}/`, count: 1 });
      }
      return { activities: acts, coverage: 'partial', note: `LeetCode shares only recent solves, so this is at least ${acts.length}.` };
    } catch {
      return empty;
    }
  },
};
