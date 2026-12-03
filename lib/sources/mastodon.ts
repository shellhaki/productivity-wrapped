import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJson } from '../http';
import { clip, stripHtml, urlsIn } from '../text';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';
import { socialHighlights } from './bluesky';

const LABEL = 'Mastodon';
export const DEFAULT_INSTANCE = 'mastodon.social';

const accountSchema = z.object({
  id: z.string(),
  username: z.string(),
  acct: z.string(),
  display_name: z.string().optional(),
  avatar: z.string().optional(),
  note: z.string().optional(),
  url: z.string(),
  followers_count: z.number().optional(),
  statuses_count: z.number().optional(),
  fields: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
});
const statusesSchema = z.array(
  z.object({
    id: z.string(),
    created_at: z.string(),
    in_reply_to_id: z.string().nullable().optional(),
    url: z.string().nullable().optional(),
    content: z.string(),
    favourites_count: z.number().optional(),
    reblogs_count: z.number().optional(),
    replies_count: z.number().optional(),
  }),
);

/** Handles are stored as user@instance; a bare user is on mastodon.social. */
function split(handle: string): { user: string; instance: string } {
  const [user, instance] = handle.split('@');
  return { user, instance: instance || DEFAULT_INSTANCE };
}

function normalize(h: string): string {
  const t = h.trim().replace(/^@/, '');
  const [user, instance] = t.split('@');
  return `${user}@${(instance || DEFAULT_INSTANCE).toLowerCase()}`;
}

async function lookupAccount(handle: string) {
  const { user, instance } = split(handle);
  return fetchJson(`https://${instance}/api/v1/accounts/lookup?acct=${encodeURIComponent(user)}`, accountSchema, { label: LABEL, allow404: true });
}

export const mastodon: SourceAdapter = {
  id: 'mastodon',
  label: 'Mastodon',
  world: 'social',
  noun: 'Mastodon account',
  handlePattern: /^[A-Za-z0-9_]{1,30}@[a-z0-9-]+(\.[a-z0-9-]+)+$/,
  normalize,
  profileUrl: (h) => {
    const { user, instance } = split(h);
    return `https://${instance}/@${user}`;
  },

  async find(handle): Promise<Profile | null> {
    const a = await lookupAccount(handle);
    if (!a) return null;
    const { instance } = split(handle);
    return {
      source: 'mastodon', handle: `${a.username}@${instance}`, displayName: a.display_name || undefined, avatarUrl: a.avatar, url: a.url,
      summary: `${(a.statuses_count ?? 0).toLocaleString('en-US')} posts · ${(a.followers_count ?? 0).toLocaleString('en-US')} followers`,
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const a = await lookupAccount(handle);
    if (!a) throw new SourceError('not_found', `No Mastodon account called ${handle}.`);
    const { instance } = split(handle);
    const acts: Activity[] = [];
    let maxId: string | undefined;
    let complete = false;
    for (let page = 0; page < 25; page++) {
      const url = `https://${instance}/api/v1/accounts/${a.id}/statuses?limit=40&exclude_reblogs=true${maxId ? `&max_id=${maxId}` : ''}`;
      const list = await fetchJson(url, statusesSchema, { label: LABEL, timeoutMs: 15_000 });
      if (!list || list.length === 0) { complete = true; break; }
      let older = 0;
      for (const s of list) {
        const at = new Date(s.created_at);
        if (at < from) { older++; continue; }
        if (at > to) continue;
        acts.push({
          source: 'mastodon', type: s.in_reply_to_id ? 'comment' : 'post', at: at.toISOString(),
          title: clip(stripHtml(s.content), 140) || 'Post', url: s.url ?? a.url, count: 1,
          metrics: { likes: s.favourites_count ?? 0, reposts: s.reblogs_count ?? 0, comments: s.replies_count ?? 0 },
        });
      }
      maxId = list[list.length - 1].id;
      if (older >= 3) { complete = true; break; } // newest first; pinned posts can be old
    }
    return {
      activities: acts,
      coverage: complete ? 'full' : 'partial',
      note: complete ? undefined : 'Very active account: we read the newest 1,000 posts.',
      highlights: socialHighlights('mastodon', acts, { likes: 'favourites', reposts: 'boosts' }),
    };
  },
};

export async function mastodonProof(handle: string): Promise<{ bio: string; links: string[] } | null> {
  const a = await lookupAccount(handle);
  if (!a) return null;
  const fields = (a.fields ?? []).map((f) => f.value).join(' ');
  return { bio: `${stripHtml(a.note ?? '')} ${stripHtml(fields)}`, links: urlsIn(`${a.note ?? ''} ${fields}`) };
}
