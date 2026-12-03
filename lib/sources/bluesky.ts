import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJsonAnyStatus } from '../http';
import { clip, urlsIn } from '../text';
import type { Activity, FetchResult, Highlight, Profile, SourceAdapter } from '../types';

const LABEL = 'Bluesky';
const API = 'https://public.api.bsky.app/xrpc';

const profileSchema = z.object({
  did: z.string(),
  handle: z.string(),
  displayName: z.string().optional(),
  avatar: z.string().optional(),
  description: z.string().optional(),
  followersCount: z.number().optional(),
  postsCount: z.number().optional(),
});
const feedSchema = z.object({
  cursor: z.string().optional(),
  feed: z.array(
    z.object({
      reason: z.object({ $type: z.string() }).passthrough().optional(),
      post: z.object({
        uri: z.string(),
        author: z.object({ did: z.string() }),
        record: z.object({ createdAt: z.string(), text: z.string().optional(), reply: z.unknown().optional() }).passthrough(),
        likeCount: z.number().optional(),
        repostCount: z.number().optional(),
        replyCount: z.number().optional(),
      }),
    }),
  ),
});

/** "alice" means alice.bsky.social; a custom domain handle is used as given. */
function normalize(h: string): string {
  const t = h.trim().replace(/^@/, '').toLowerCase();
  return t.includes('.') ? t : `${t}.bsky.social`;
}

async function getProfile(handle: string) {
  const { status, data } = await fetchJsonAnyStatus(`${API}/app.bsky.actor.getProfile?actor=${encodeURIComponent(handle)}`, z.unknown(), { label: LABEL });
  if (status === 400 || status === 404) return null;
  if (status >= 400) throw new SourceError('unavailable', `${LABEL} answered with an error (${status}).`);
  const p = profileSchema.safeParse(data);
  if (!p.success) throw new SourceError('unavailable', `${LABEL} changed its response format.`);
  return p.data;
}

const postUrl = (handle: string, uri: string) => `https://bsky.app/profile/${handle}/post/${uri.split('/').pop()}`;

export const bluesky: SourceAdapter = {
  id: 'bluesky',
  label: 'Bluesky',
  world: 'social',
  noun: 'Bluesky handle',
  handlePattern: /^(?=.{3,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/,
  normalize,
  profileUrl: (h) => `https://bsky.app/profile/${h}`,

  async find(handle): Promise<Profile | null> {
    const p = await getProfile(handle);
    if (!p) return null;
    return {
      source: 'bluesky', handle: p.handle, displayName: p.displayName || undefined, avatarUrl: p.avatar, url: `https://bsky.app/profile/${p.handle}`,
      summary: `${(p.postsCount ?? 0).toLocaleString('en-US')} posts · ${(p.followersCount ?? 0).toLocaleString('en-US')} followers`,
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const p = await getProfile(handle);
    if (!p) throw new SourceError('not_found', `No Bluesky account called ${handle}.`);
    const acts: Activity[] = [];
    let cursor: string | undefined;
    let pages = 0;
    let complete = false;
    while (pages < 40) {
      pages++;
      const url = `${API}/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(p.did)}&limit=100&filter=posts_with_replies${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const { status, data } = await fetchJsonAnyStatus(url, z.unknown(), { label: LABEL, timeoutMs: 15_000 });
      if (status >= 400) throw new SourceError('unavailable', `${LABEL} answered with an error (${status}).`);
      const page = feedSchema.safeParse(data);
      if (!page.success) throw new SourceError('unavailable', `${LABEL} changed its response format.`);
      let older = 0;
      for (const item of page.data.feed) {
        const post = item.post;
        if (item.reason || post.author.did !== p.did) continue; // reposts and pins of others
        const at = new Date(post.record.createdAt);
        if (Number.isNaN(at.getTime())) continue;
        if (at < from) { older++; continue; }
        if (at > to) continue;
        acts.push({
          source: 'bluesky', type: post.record.reply ? 'comment' : 'post', at: at.toISOString(),
          title: clip(post.record.text ?? '', 140) || 'Post', url: postUrl(p.handle, post.uri), count: 1,
          metrics: { likes: post.likeCount ?? 0, reposts: post.repostCount ?? 0, comments: post.replyCount ?? 0 },
        });
      }
      cursor = page.data.cursor;
      if (!cursor || page.data.feed.length === 0) { complete = true; break; }
      if (older >= 5) { complete = true; break; } // feed is newest first; a pinned post can be old
    }
    return {
      activities: acts,
      coverage: complete ? 'full' : 'partial',
      note: complete ? undefined : 'Very active account: we read the newest 4,000 posts.',
      highlights: socialHighlights('bluesky', acts, { likes: 'likes', reposts: 'reposts' }),
    };
  },
};

/** Shared by Bluesky and Mastodon: most-liked post, likes received, post count. */
export function socialHighlights(source: 'bluesky' | 'mastodon', acts: Activity[], names: { likes: string; reposts: string }): Highlight[] {
  const out: Highlight[] = [];
  const posts = acts.filter((a) => a.type === 'post');
  const likes = acts.reduce((s, a) => s + (a.metrics?.likes ?? 0), 0);
  const reposts = acts.reduce((s, a) => s + (a.metrics?.reposts ?? 0), 0);
  const replies = acts.filter((a) => a.type === 'comment').length;
  if (posts.length + replies > 0) {
    out.push({
      id: `${source}_posts`, source, kind: 'stat', eyebrow: 'You posted', weight: 40, value: posts.length, unit: posts.length === 1 ? 'post' : 'posts',
      sub: replies ? `plus ${replies.toLocaleString('en-US')} replies` : undefined,
    });
  }
  if (likes > 0) {
    out.push({ id: `${source}_likes`, source, kind: 'stat', eyebrow: 'People hit like', weight: 55, value: likes, unit: names.likes, sub: reposts ? `and ${reposts.toLocaleString('en-US')} ${names.reposts}` : undefined });
  }
  const top = [...posts].sort((a, b) => (b.metrics?.likes ?? 0) - (a.metrics?.likes ?? 0))[0];
  if (top && (top.metrics?.likes ?? 0) >= 3) {
    out.push({
      id: `${source}_top_post`, source, kind: 'spotlight', eyebrow: 'Your most-loved post', weight: 80, title: top.title ?? 'Post', quote: top.title,
      sub: `${(top.metrics?.likes ?? 0).toLocaleString('en-US')} ${names.likes}`, url: top.url,
    });
  }
  return out;
}

export async function blueskyProof(handle: string): Promise<{ bio: string; links: string[] } | null> {
  const p = await getProfile(handle);
  if (!p) return null;
  return { bio: p.description ?? '', links: urlsIn(p.description ?? '') };
}
