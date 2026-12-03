import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJsonAnyStatus } from '../http';
import { MONTHS } from '../months';
import type { Activity, FetchResult, Highlight, Profile, SourceAdapter } from '../types';

const LABEL = 'Last.fm';
const API = 'https://ws.audioscrobbler.com/2.0/';

export function lastfmEnabled(): boolean {
  return !!process.env.LASTFM_API_KEY;
}

const errSchema = z.object({ error: z.number(), message: z.string().optional() });
const infoSchema = z.object({ user: z.object({ name: z.string(), realname: z.string().optional(), url: z.string(), playcount: z.coerce.number().optional(), image: z.array(z.object({ '#text': z.string(), size: z.string() })).optional() }) });
const recentSchema = z.object({ recenttracks: z.object({ '@attr': z.object({ total: z.coerce.number() }) }).passthrough() });
const artistsSchema = z.object({ weeklyartistchart: z.object({ artist: z.array(z.object({ name: z.string(), playcount: z.coerce.number(), url: z.string() })).default([]) }).passthrough() });
const tracksSchema = z.object({ weeklytrackchart: z.object({ track: z.array(z.object({ name: z.string(), playcount: z.coerce.number(), url: z.string(), artist: z.object({ '#text': z.string() }) })).default([]) }).passthrough() });

async function call<T>(params: Record<string, string>, schema: z.ZodType<T>): Promise<T | null> {
  const key = process.env.LASTFM_API_KEY;
  if (!key) throw new SourceError('unavailable', 'Last.fm is switched off on this server.');
  const qs = new URLSearchParams({ ...params, api_key: key, format: 'json' });
  const { data } = await fetchJsonAnyStatus(`${API}?${qs}`, z.unknown(), { label: LABEL, timeoutMs: 15_000 });
  const err = errSchema.safeParse(data);
  if (err.success) {
    if (err.data.error === 6) return null; // user not found
    if (err.data.error === 29) throw new SourceError('rate_limited', 'Last.fm rate limit hit. Try again in a minute.');
    if (err.data.error === 17) throw new SourceError('unavailable', 'This Last.fm profile keeps its listening history private.');
    throw new SourceError('unavailable', `Last.fm could not answer (${err.data.error}).`);
  }
  const p = schema.safeParse(data);
  if (!p.success) throw new SourceError('unavailable', `${LABEL} changed its response format.`);
  return p.data;
}

const sec = (d: Date) => String(Math.floor(d.getTime() / 1000));

export const lastfm: SourceAdapter = {
  id: 'lastfm',
  label: 'Last.fm',
  world: 'music',
  noun: 'Last.fm username',
  handlePattern: /^[A-Za-z][A-Za-z0-9_-]{1,14}$/,
  normalize: (h) => h.trim().replace(/^@/, ''),
  profileUrl: (h) => `https://www.last.fm/user/${h}`,

  async find(handle): Promise<Profile | null> {
    const r = await call({ method: 'user.getinfo', user: handle }, infoSchema);
    if (!r) return null;
    const img = r.user.image?.find((i) => i.size === 'large')?.['#text'];
    return {
      source: 'lastfm', handle: r.user.name, displayName: r.user.realname || undefined, avatarUrl: img || undefined, url: r.user.url,
      summary: `${(r.user.playcount ?? 0).toLocaleString('en-US')} scrobbles all-time`,
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const info = await call({ method: 'user.getinfo', user: handle }, infoSchema);
    if (!info) throw new SourceError('not_found', `No Last.fm user called ${handle}.`);
    const user = info.user.name;
    // One cheap call per month gives the monthly totals (limit=1 still returns the total in @attr).
    const months: { m: number; from: Date; to: Date }[] = [];
    for (let m = from.getUTCMonth(); m <= to.getUTCMonth() && from.getUTCFullYear() === to.getUTCFullYear(); m++) {
      const a = new Date(Date.UTC(from.getUTCFullYear(), m, 1));
      const b = new Date(Math.min(Date.UTC(from.getUTCFullYear(), m + 1, 1) - 1000, to.getTime()));
      months.push({ m, from: a < from ? from : a, to: b });
    }
    const counts = await Promise.all(months.map((x) => call({ method: 'user.getrecenttracks', user, limit: '1', from: sec(x.from), to: sec(x.to) }, recentSchema)));
    const [artists, tracks] = await Promise.all([
      call({ method: 'user.getweeklyartistchart', user, from: sec(from), to: sec(to) }, artistsSchema),
      call({ method: 'user.getweeklytrackchart', user, from: sec(from), to: sec(to) }, tracksSchema),
    ]);
    const monthly = months.map((x, i) => ({ m: x.m, n: counts[i]?.recenttracks['@attr'].total ?? 0 }));
    const total = monthly.reduce((s, x) => s + x.n, 0);
    // Scrobbles come per month, not per day, so they are tagged `detail`: they shape highlights, not the daily heatmap.
    const acts: Activity[] = monthly
      .filter((x) => x.n > 0)
      .map((x) => ({ source: 'lastfm', type: 'listen', at: `${from.getUTCFullYear()}-${String(x.m + 1).padStart(2, '0')}-01`, count: x.n, tags: ['detail', 'month'] }));
    return {
      activities: acts, coverage: 'full', totals: { scrobbles: total },
      highlights: musicHighlights(total, monthly, artists?.weeklyartistchart.artist ?? [], tracks?.weeklytrackchart.track ?? [], `https://www.last.fm/user/${user}/library`),
    };
  },
};

type A = { name: string; playcount: number; url: string };
type T = A & { artist: { '#text': string } };

export function musicHighlights(total: number, monthly: { m: number; n: number }[], artists: A[], tracks: T[], url: string): Highlight[] {
  const out: Highlight[] = [];
  if (!total) return out;
  out.push({ id: 'lastfm_scrobbles', source: 'lastfm', kind: 'stat', eyebrow: 'Songs played', weight: 75, value: total, unit: 'scrobbles', sub: `roughly ${Math.round((total * 3.5) / 60).toLocaleString('en-US')} hours of music`, url });
  if (artists[0]) out.push({ id: 'lastfm_top_artist', source: 'lastfm', kind: 'spotlight', eyebrow: 'Your number one artist', weight: 95, title: artists[0].name, sub: `${artists[0].playcount.toLocaleString('en-US')} plays`, url: artists[0].url });
  if (artists.length >= 3) out.push({ id: 'lastfm_artists', source: 'lastfm', kind: 'list', eyebrow: 'Your top artists', weight: 85, title: 'Top artists', items: artists.slice(0, 5).map((a) => ({ name: a.name, value: a.playcount, sub: `${a.playcount.toLocaleString('en-US')} plays`, url: a.url })) });
  if (tracks.length >= 3) out.push({ id: 'lastfm_tracks', source: 'lastfm', kind: 'list', eyebrow: 'Songs on repeat', weight: 80, title: 'Top songs', items: tracks.slice(0, 5).map((t) => ({ name: t.name, sub: `${t.artist['#text']} · ${t.playcount} plays`, value: t.playcount, url: t.url })) });
  const loud = [...monthly].sort((a, b) => b.n - a.n)[0];
  if (loud && monthly.length >= 2) out.push({ id: 'lastfm_month', source: 'lastfm', kind: 'spotlight', eyebrow: 'Your loudest month', weight: 35, title: MONTHS[loud.m], sub: `${loud.n.toLocaleString('en-US')} scrobbles` });
  return out;
}
