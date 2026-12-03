import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchText } from '../http';
import { xmlTag } from '../text';
import type { Activity, FetchResult, Highlight, Profile, SourceAdapter } from '../types';

const LABEL = 'Letterboxd';

const entrySchema = z.object({
  title: z.string().min(1),
  year: z.string().optional(),
  link: z.string().url(),
  watched: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rating: z.number().min(0.5).max(5).optional(),
  rewatch: z.boolean(),
  liked: z.boolean(),
  poster: z.string().url().optional(),
});
export type DiaryEntry = z.infer<typeof entrySchema>;

/** Diary entries from a Letterboxd RSS feed. Items without a watched date (lists, plain reviews) are skipped. */
export function parseDiary(xml: string): { name?: string; entries: DiaryEntry[] } {
  const name = xmlTag(xml.split('<item>')[0] ?? '', 'title')?.replace(/^Letterboxd - /, '');
  const entries: DiaryEntry[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const b = m[1];
    const rating = xmlTag(b, 'letterboxd:memberRating');
    const parsed = entrySchema.safeParse({
      title: xmlTag(b, 'letterboxd:filmTitle'),
      year: xmlTag(b, 'letterboxd:filmYear'),
      link: xmlTag(b, 'link'),
      watched: xmlTag(b, 'letterboxd:watchedDate'),
      rating: rating ? Number(rating) : undefined,
      rewatch: xmlTag(b, 'letterboxd:rewatch') === 'Yes',
      liked: xmlTag(b, 'letterboxd:memberLike') === 'Yes',
      poster: b.match(/<img src="([^"]+)"/)?.[1],
    });
    if (parsed.success) entries.push(parsed.data);
  }
  return { name, entries };
}

async function feed(handle: string) {
  const xml = await fetchText(`https://letterboxd.com/${encodeURIComponent(handle)}/rss/`, { label: LABEL, allow404: true });
  if (xml === null || !xml.includes('<rss')) return null;
  return parseDiary(xml);
}

const stars = (r: number) => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');

export function filmHighlights(entries: DiaryEntry[], handle: string): Highlight[] {
  const out: Highlight[] = [];
  if (!entries.length) return out;
  const rewatches = entries.filter((e) => e.rewatch).length;
  out.push({
    id: 'letterboxd_films', source: 'letterboxd', kind: 'stat', eyebrow: 'Films logged', weight: 65, value: entries.length, unit: entries.length === 1 ? 'film' : 'films',
    sub: rewatches ? `${rewatches} of them rewatches` : undefined, url: `https://letterboxd.com/${handle}/films/diary/`,
  });
  const rated = entries.filter((e) => e.rating !== undefined);
  const top = [...rated].sort((a, b) => b.rating! - a.rating! || Number(b.liked) - Number(a.liked) || b.watched.localeCompare(a.watched)).slice(0, 5);
  if (top.length >= 3) {
    out.push({
      id: 'letterboxd_top', source: 'letterboxd', kind: 'list', eyebrow: 'Your top-rated films', weight: 85, title: 'Top films',
      items: top.map((e) => ({ name: e.title, sub: `${e.year ? `${e.year} · ` : ''}${stars(e.rating!)}`, url: e.link, image: e.poster })),
    });
  }
  if (rated.length >= 5) {
    const avg = rated.reduce((s, e) => s + e.rating!, 0) / rated.length;
    out.push({ id: 'letterboxd_avg', source: 'letterboxd', kind: 'stat', eyebrow: 'Your average rating', weight: 40, value: Math.round(avg * 10) / 10, decimals: 1, unit: 'stars', sub: avg >= 3.8 ? 'Generous. Very generous.' : avg <= 2.8 ? 'A tough crowd of one.' : 'Fair but firm.' });
  }
  const first = [...entries].sort((a, b) => a.watched.localeCompare(b.watched))[0];
  out.push({ id: 'letterboxd_first', source: 'letterboxd', kind: 'spotlight', eyebrow: 'First film in this stretch', weight: 30, title: first.title, sub: `${first.year ? `${first.year}, ` : ''}watched ${first.watched}`, url: first.link, image: first.poster });
  return out;
}

export const letterboxd: SourceAdapter = {
  id: 'letterboxd',
  label: 'Letterboxd',
  world: 'film',
  noun: 'Letterboxd username',
  handlePattern: /^[a-z0-9_]{2,15}$/,
  normalize: (h) => h.trim().replace(/^@/, '').toLowerCase(),
  profileUrl: (h) => `https://letterboxd.com/${h}/`,

  async find(handle): Promise<Profile | null> {
    const f = await feed(handle);
    if (!f) return null;
    return { source: 'letterboxd', handle, displayName: f.name, url: `https://letterboxd.com/${handle}/`, summary: `${f.entries.length} recent diary entries` };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const f = await feed(handle);
    if (!f) throw new SourceError('not_found', `No Letterboxd member called ${handle}.`);
    const fromD = from.toISOString().slice(0, 10);
    const toD = to.toISOString().slice(0, 10);
    // Watched dates are the member's own local dates, so compare as dates.
    const entries = f.entries.filter((e) => e.watched >= fromD && e.watched <= toD);
    const acts: Activity[] = entries.map((e) => ({
      source: 'letterboxd', type: 'watch', at: e.watched, title: e.year ? `${e.title} (${e.year})` : e.title, url: e.link, count: 1,
      metrics: e.rating ? { rating: e.rating } : undefined, tags: e.rewatch ? ['rewatch'] : undefined,
    }));
    return {
      activities: acts, coverage: 'partial',
      note: `Letterboxd's feed shows only recent diary entries, so this is at least ${acts.length}.`,
      highlights: filmHighlights(entries, handle),
    };
  },
};
