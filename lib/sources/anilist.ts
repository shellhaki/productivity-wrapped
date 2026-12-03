import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJsonAnyStatus } from '../http';
import type { Activity, FetchResult, Highlight, Profile, SourceAdapter } from '../types';

const LABEL = 'AniList';
const URL_ = 'https://graphql.anilist.co';

const userSchema = z.object({
  data: z.object({
    User: z
      .object({
        id: z.number(),
        name: z.string(),
        siteUrl: z.string(),
        avatar: z.object({ large: z.string().nullable().optional() }).nullable().optional(),
        about: z.string().nullable().optional(),
        statistics: z.object({ anime: z.object({ count: z.number(), episodesWatched: z.number() }), manga: z.object({ count: z.number(), chaptersRead: z.number() }) }).optional(),
      })
      .nullable(),
  }).nullable(),
});
const media = z.object({
  id: z.number(),
  type: z.enum(['ANIME', 'MANGA']),
  title: z.object({ userPreferred: z.string().nullable().optional(), english: z.string().nullable().optional() }),
  coverImage: z.object({ large: z.string().nullable().optional() }).nullable().optional(),
  genres: z.array(z.string()).nullable().optional(),
  siteUrl: z.string(),
});
const activitySchema = z.object({ id: z.number(), createdAt: z.number(), status: z.string().nullable(), progress: z.string().nullable(), media: media.nullable() }).partial({ media: true });
const pageSchema = z.object({
  data: z.object({ Page: z.object({ pageInfo: z.object({ hasNextPage: z.boolean().nullable() }), activities: z.array(z.union([activitySchema, z.object({}).strict()])) }) }).nullable(),
});

async function gql<T>(query: string, variables: Record<string, unknown>, schema: z.ZodType<T>) {
  const { status, data } = await fetchJsonAnyStatus(URL_, schema, {
    label: LABEL, timeoutMs: 15_000,
    init: { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ query, variables }) },
  });
  return { status, data };
}

const USER_Q = 'query($n:String){User(name:$n){id name siteUrl avatar{large} about statistics{anime{count episodesWatched} manga{count chaptersRead}}}}';
const ACT_Q = 'query($id:Int,$a:Int,$b:Int,$p:Int){Page(page:$p,perPage:50){pageInfo{hasNextPage} activities(userId:$id,createdAt_greater:$a,createdAt_lesser:$b,sort:ID_DESC,type_in:[ANIME_LIST,MANGA_LIST]){... on ListActivity{id createdAt status progress media{id type title{userPreferred english} coverImage{large} genres siteUrl}}}}}';

async function getUser(handle: string) {
  const { status, data } = await gql(USER_Q, { n: handle }, userSchema);
  if (status === 404 || !data.data?.User) return null;
  return data.data.User;
}

/** "watched episode" with progress "4 - 6" is 3 episodes; "completed" with no progress is 1. */
export function unitsOf(status: string | null, progress: string | null): number {
  if (!status || /plans to|paused|dropped/.test(status)) return 0;
  if (!progress) return /completed|watched|read|rewatched|reread/.test(status) ? 1 : 0;
  const m = progress.match(/^(\d+)\s*-\s*(\d+)$/);
  if (m) return Math.max(1, Number(m[2]) - Number(m[1]) + 1);
  return /^\d+$/.test(progress.trim()) ? 1 : 0;
}

export const anilist: SourceAdapter = {
  id: 'anilist',
  label: 'AniList',
  world: 'anime',
  noun: 'AniList username',
  handlePattern: /^[A-Za-z0-9_-]{2,20}$/,
  normalize: (h) => h.trim().replace(/^@/, ''),
  profileUrl: (h) => `https://anilist.co/user/${h}/`,

  async find(handle): Promise<Profile | null> {
    const u = await getUser(handle);
    if (!u) return null;
    const a = u.statistics?.anime;
    return {
      source: 'anilist', handle: u.name, avatarUrl: u.avatar?.large ?? undefined, url: `https://anilist.co/user/${u.name}/`,
      summary: a ? `${a.count.toLocaleString('en-US')} anime · ${a.episodesWatched.toLocaleString('en-US')} episodes all-time` : 'AniList member',
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const u = await getUser(handle);
    if (!u) throw new SourceError('not_found', `No AniList user called ${handle}.`);
    const acts: Activity[] = [];
    let complete = false;
    for (let p = 1; p <= 20; p++) {
      const { status, data } = await gql(ACT_Q, { id: u.id, a: Math.floor(from.getTime() / 1000), b: Math.ceil(to.getTime() / 1000), p }, pageSchema);
      if (status >= 400 || !data.data) throw new SourceError('unavailable', `${LABEL} answered with an error (${status}).`);
      for (const raw of data.data.Page.activities) {
        if (!('createdAt' in raw) || !raw.media) continue;
        const n = unitsOf(raw.status, raw.progress);
        if (!n) continue;
        const m = raw.media;
        acts.push({
          source: 'anilist', type: m.type === 'ANIME' ? 'watch' : 'read', at: new Date(raw.createdAt * 1000).toISOString(),
          title: m.title.english || m.title.userPreferred || 'Untitled', url: m.siteUrl, count: n,
          tags: [`media:${m.id}`, ...(m.genres ?? []).map((g) => `genre:${g}`), ...(m.coverImage?.large ? [`img:${m.coverImage.large}`] : [])],
        });
      }
      if (!data.data.Page.pageInfo.hasNextPage) { complete = true; break; }
    }
    return {
      activities: acts, coverage: complete ? 'full' : 'partial',
      note: complete ? undefined : 'Huge year: we read your newest 1,000 list updates.',
      highlights: animeHighlights(acts),
    };
  },
};

export function animeHighlights(acts: Activity[]): Highlight[] {
  const out: Highlight[] = [];
  const eps = acts.filter((a) => a.type === 'watch').reduce((s, a) => s + a.count, 0);
  const chapters = acts.filter((a) => a.type === 'read').reduce((s, a) => s + a.count, 0);
  if (eps) out.push({ id: 'anilist_eps', source: 'anilist', kind: 'stat', eyebrow: 'Episodes watched', weight: 70, value: eps, unit: 'episodes', sub: `about ${Math.round((eps * 24) / 60).toLocaleString('en-US')} hours of anime` });
  if (chapters) out.push({ id: 'anilist_chapters', source: 'anilist', kind: 'stat', eyebrow: 'Manga chapters read', weight: 50, value: chapters, unit: 'chapters' });
  const shows = new Map<string, { name: string; url?: string; image?: string; n: number }>();
  const genres = new Map<string, number>();
  for (const a of acts) {
    const id = a.tags?.find((t) => t.startsWith('media:')) ?? a.title ?? '';
    const cur = shows.get(id) ?? { name: a.title ?? '', url: a.url, image: a.tags?.find((t) => t.startsWith('img:'))?.slice(4), n: 0 };
    cur.n += a.count;
    shows.set(id, cur);
    for (const g of a.tags ?? []) if (g.startsWith('genre:')) genres.set(g.slice(6), (genres.get(g.slice(6)) ?? 0) + a.count);
  }
  const top = [...shows.values()].sort((a, b) => b.n - a.n).slice(0, 5);
  if (top.length >= 2) out.push({ id: 'anilist_top', source: 'anilist', kind: 'list', eyebrow: 'What you could not stop watching', weight: 80, title: 'Top series', items: top.map((s) => ({ name: s.name, value: s.n, sub: `${s.n} ${s.n === 1 ? 'update' : 'eps/chapters'}`, url: s.url, image: s.image })) });
  const g = [...genres.entries()].sort((a, b) => b[1] - a[1])[0];
  if (g) out.push({ id: 'anilist_genre', source: 'anilist', kind: 'spotlight', eyebrow: 'Your genre of the year', weight: 45, title: g[0], sub: 'by episodes and chapters' });
  return out;
}
