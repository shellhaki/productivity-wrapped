import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJson } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

const LABEL = 'Hacker News';
const PER_PAGE = 1000;
const MAX_PAGES = 10;

const userSchema = z.object({ username: z.string(), karma: z.number().nullable().optional() });
const fbUserSchema = z.object({ id: z.string(), karma: z.number().optional() }).nullable();
const hitSchema = z.object({
  objectID: z.string(),
  created_at: z.string(),
  created_at_i: z.number(),
  _tags: z.array(z.string()),
  title: z.string().nullable().optional(),
  story_title: z.string().nullable().optional(),
  points: z.number().nullable().optional(),
});
const searchSchema = z.object({ hits: z.array(hitSchema), nbHits: z.number() });

export const hn: SourceAdapter = {
  id: 'hn',
  label: 'Hacker News',
  world: 'social',
  noun: 'Hacker News user',
  handlePattern: /^[A-Za-z0-9_-]{2,15}$/,
  normalize: (h) => h.trim(),
  profileUrl: (h) => `https://news.ycombinator.com/user?id=${h}`,

  async find(handle): Promise<Profile | null> {
    let user: { username: string; karma?: number | null } | null = null;
    try {
      user = await fetchJson(`https://hn.algolia.com/api/v1/users/${encodeURIComponent(handle)}`, userSchema, { label: LABEL, allow404: true });
    } catch (e) {
      // Algolia answers unknown users with a 500; the official API answers null. Ask it to be sure.
      if (!(e instanceof SourceError) || e.kind !== 'unavailable') throw e;
      const fb = await fetchJson(`https://hacker-news.firebaseio.com/v0/user/${encodeURIComponent(handle)}.json`, fbUserSchema, { label: LABEL });
      user = fb ? { username: fb.id, karma: fb.karma } : null;
    }
    if (!user) return null;
    return { source: 'hn', handle: user.username, url: `https://news.ycombinator.com/user?id=${user.username}`, summary: `${user.karma ?? 0} karma` };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const acts: Activity[] = [];
    const fromS = Math.floor(from.getTime() / 1000);
    let upper = Math.floor(to.getTime() / 1000) + 1;
    let complete = false;
    for (let page = 0; page < MAX_PAGES; page++) {
      const filters = encodeURIComponent(`created_at_i>=${fromS},created_at_i<${upper}`);
      const data = await fetchJson(
        `https://hn.algolia.com/api/v1/search_by_date?tags=author_${encodeURIComponent(handle)}&hitsPerPage=${PER_PAGE}&numericFilters=${filters}`,
        searchSchema,
        { label: LABEL, timeoutMs: 15_000 },
      );
      const hits = data?.hits ?? [];
      for (const h of hits) {
        const url = `https://news.ycombinator.com/item?id=${h.objectID}`;
        if (h._tags.includes('story')) {
          acts.push({ source: 'hn', type: 'post', at: h.created_at, title: h.title ?? undefined, url, count: 1, metrics: { points: h.points ?? 0 } });
        } else if (h._tags.includes('comment')) {
          acts.push({ source: 'hn', type: 'comment', at: h.created_at, title: h.story_title ?? undefined, url, count: 1 });
        }
      }
      if (hits.length < PER_PAGE) {
        complete = true;
        break;
      }
      upper = Math.min(...hits.map((h) => h.created_at_i));
    }
    return { activities: acts, coverage: complete ? 'full' : 'partial', note: complete ? undefined : `Read the latest ${PER_PAGE * MAX_PAGES} items.` };
  },
};
