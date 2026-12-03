import { z } from 'zod';
import { fetchJson, queued } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

const LABEL = 'DEV';
/** DEV rate-limits anonymous reads: one request at a time, spaced out, per server instance. */
const GAP_MS = 400;

const userSchema = z.object({
  username: z.string(),
  name: z.string().nullable().optional(),
  profile_image: z.string().nullable().optional(),
  github_username: z.string().nullable().optional(),
  website_url: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
});

const articleSchema = z.object({
  title: z.string(),
  url: z.string(),
  published_timestamp: z.string().nullable().optional(),
  published_at: z.string().nullable().optional(),
  public_reactions_count: z.number().optional().default(0),
  comments_count: z.number().optional().default(0),
  tag_list: z.union([z.array(z.string()), z.string()]).optional(),
});

function getUser(handle: string) {
  return queued('dev.to', GAP_MS, () =>
    fetchJson(`https://dev.to/api/users/by_username?url=${encodeURIComponent(handle)}`, userSchema, { label: LABEL, allow404: true }),
  );
}

export const dev: SourceAdapter = {
  id: 'dev',
  label: 'DEV',
  world: 'writing',
  noun: 'DEV user',
  handlePattern: /^[A-Za-z0-9_]{1,30}$/,
  normalize: (h) => h.trim().replace(/^@/, ''),
  profileUrl: (h) => `https://dev.to/${h}`,

  async find(handle): Promise<Profile | null> {
    const u = await getUser(handle);
    if (!u) return null;
    return { source: 'dev', handle: u.username, displayName: u.name ?? undefined, avatarUrl: u.profile_image ?? undefined, url: `https://dev.to/${u.username}`, summary: 'DEV writer' };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const acts: Activity[] = [];
    const perPage = 1000;
    let complete = false;
    for (let page = 1; page <= 3; page++) {
      const list = await queued('dev.to', GAP_MS, () =>
        fetchJson(`https://dev.to/api/articles?username=${encodeURIComponent(handle)}&per_page=${perPage}&page=${page}`, z.array(articleSchema), { label: LABEL, timeoutMs: 15_000 }),
      );
      const items = list ?? [];
      for (const a of items) {
        const at = a.published_timestamp ?? a.published_at;
        if (!at) continue;
        const d = new Date(at);
        if (d < from || d > to) continue;
        const tags = Array.isArray(a.tag_list) ? a.tag_list : (a.tag_list ?? '').split(',').map((t) => t.trim()).filter(Boolean);
        acts.push({ source: 'dev', type: 'post', at, title: a.title, url: a.url, count: 1, metrics: { reactions: a.public_reactions_count, comments: a.comments_count }, tags });
      }
      if (items.length < perPage) {
        complete = true;
        break;
      }
    }
    return { activities: acts, coverage: complete ? 'full' : 'partial', note: complete ? undefined : 'Only the latest 3000 DEV posts were read.' };
  },
};

export async function devProof(handle: string): Promise<{ bio: string; links: string[] } | null> {
  const u = await getUser(handle);
  if (!u) return null;
  const links = [u.website_url ?? '', u.github_username ? `https://github.com/${u.github_username}` : ''].filter(Boolean);
  return { bio: u.summary ?? '', links };
}
