import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJsonAnyStatus } from '../http';
import type { Activity, FetchResult, Highlight, Profile, SourceAdapter } from '../types';

const LABEL = 'YouTube';
const API = 'https://www.googleapis.com/youtube/v3';

export function youtubeEnabled(): boolean {
  return !!process.env.YOUTUBE_API_KEY;
}

const channelSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        snippet: z.object({ title: z.string(), customUrl: z.string().optional(), thumbnails: z.record(z.string(), z.object({ url: z.string() })).optional() }),
        statistics: z.object({ subscriberCount: z.coerce.number().optional(), videoCount: z.coerce.number().optional() }).optional(),
        contentDetails: z.object({ relatedPlaylists: z.object({ uploads: z.string() }) }),
      }),
    )
    .optional(),
});
const playlistSchema = z.object({
  nextPageToken: z.string().optional(),
  items: z.array(z.object({ snippet: z.object({ title: z.string(), thumbnails: z.record(z.string(), z.object({ url: z.string() })).optional() }), contentDetails: z.object({ videoId: z.string(), videoPublishedAt: z.string().optional() }) })),
});
const videosSchema = z.object({ items: z.array(z.object({ id: z.string(), statistics: z.object({ viewCount: z.coerce.number().optional(), likeCount: z.coerce.number().optional() }).optional() })) });

async function call<T>(path: string, params: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new SourceError('unavailable', 'YouTube is switched off on this server.');
  const { status, data } = await fetchJsonAnyStatus(`${API}/${path}?${new URLSearchParams({ ...params, key })}`, z.unknown(), { label: LABEL, timeoutMs: 15_000 });
  if (status === 403) throw new SourceError('rate_limited', 'YouTube quota used up for today. Try again tomorrow.');
  if (status === 404) throw new SourceError('not_found', 'YouTube could not find that channel.');
  if (status >= 400) throw new SourceError('unavailable', `${LABEL} answered with an error (${status}).`);
  const p = schema.safeParse(data);
  if (!p.success) throw new SourceError('unavailable', `${LABEL} changed its response format.`);
  return p.data;
}

async function channel(handle: string) {
  const r = await call('channels', { part: 'snippet,statistics,contentDetails', forHandle: `@${handle}` }, channelSchema);
  return r.items?.[0] ?? null;
}

const thumb = (t?: Record<string, { url: string }>) => t?.high?.url ?? t?.medium?.url ?? t?.default?.url;

export const youtube: SourceAdapter = {
  id: 'youtube',
  label: 'YouTube',
  world: 'video',
  noun: 'YouTube handle',
  handlePattern: /^[A-Za-z0-9._-]{3,30}$/,
  normalize: (h) => h.trim().replace(/^@/, ''),
  profileUrl: (h) => `https://www.youtube.com/@${h}`,

  async find(handle): Promise<Profile | null> {
    const c = await channel(handle);
    if (!c) return null;
    return {
      source: 'youtube', handle: (c.snippet.customUrl ?? `@${handle}`).replace(/^@/, ''), displayName: c.snippet.title, avatarUrl: thumb(c.snippet.thumbnails),
      url: `https://www.youtube.com/channel/${c.id}`,
      summary: `${(c.statistics?.subscriberCount ?? 0).toLocaleString('en-US')} subscribers · ${(c.statistics?.videoCount ?? 0).toLocaleString('en-US')} videos`,
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const c = await channel(handle);
    if (!c) throw new SourceError('not_found', `No YouTube channel @${handle}.`);
    const vids: { id: string; title: string; at: string; image?: string }[] = [];
    let token: string | undefined;
    let complete = false;
    for (let page = 0; page < 10; page++) {
      const r = await call('playlistItems', { part: 'snippet,contentDetails', playlistId: c.contentDetails.relatedPlaylists.uploads, maxResults: '50', ...(token ? { pageToken: token } : {}) }, playlistSchema);
      let older = 0;
      for (const it of r.items) {
        const at = it.contentDetails.videoPublishedAt;
        if (!at) continue;
        const d = new Date(at);
        if (d < from) { older++; continue; }
        if (d > to) continue;
        vids.push({ id: it.contentDetails.videoId, title: it.snippet.title, at: d.toISOString(), image: thumb(it.snippet.thumbnails) });
      }
      token = r.nextPageToken;
      if (!token || older > 0) { complete = true; break; }
    }
    const stats = new Map<string, { views: number; likes: number }>();
    for (let i = 0; i < vids.length; i += 50) {
      const r = await call('videos', { part: 'statistics', id: vids.slice(i, i + 50).map((v) => v.id).join(',') }, videosSchema);
      for (const v of r.items) stats.set(v.id, { views: v.statistics?.viewCount ?? 0, likes: v.statistics?.likeCount ?? 0 });
    }
    const acts: Activity[] = vids.map((v) => ({
      source: 'youtube', type: 'video', at: v.at, title: v.title, url: `https://www.youtube.com/watch?v=${v.id}`, count: 1,
      metrics: { views: stats.get(v.id)?.views ?? 0, likes: stats.get(v.id)?.likes ?? 0 }, tags: v.image ? [`img:${v.image}`] : undefined,
    }));
    return { activities: acts, coverage: complete ? 'full' : 'partial', note: complete ? undefined : 'We read your newest 500 uploads.', highlights: videoHighlights(acts) };
  },
};

export function videoHighlights(acts: Activity[]): Highlight[] {
  if (!acts.length) return [];
  const out: Highlight[] = [];
  const views = acts.reduce((s, a) => s + (a.metrics?.views ?? 0), 0);
  out.push({ id: 'youtube_uploads', source: 'youtube', kind: 'stat', eyebrow: 'Videos uploaded', weight: 60, value: acts.length, unit: acts.length === 1 ? 'video' : 'videos', sub: views ? `${views.toLocaleString('en-US')} views on them so far` : undefined });
  const top = [...acts].sort((a, b) => (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0))[0];
  if (top) out.push({ id: 'youtube_top', source: 'youtube', kind: 'spotlight', eyebrow: 'Your biggest upload', weight: 85, title: top.title ?? 'Video', sub: `${(top.metrics?.views ?? 0).toLocaleString('en-US')} views`, url: top.url, image: top.tags?.find((t) => t.startsWith('img:'))?.slice(4) });
  return out;
}
