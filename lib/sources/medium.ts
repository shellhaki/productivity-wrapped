import { z } from 'zod';
import { fetchText } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

const LABEL = 'Medium';

function decode(s: string): string {
  return s
    .replace(/^<!\[CDATA\[/, '')
    .replace(/\]\]>$/, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function tag(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : undefined;
}

const itemSchema = z.object({ title: z.string().min(1), link: z.string().url(), pubDate: z.string().min(1), categories: z.array(z.string()) });
export type FeedItem = z.infer<typeof itemSchema>;

/** Parse Medium's RSS. Only the fields we use; everything else is ignored. */
export function parseFeed(xml: string): { author?: string; items: FeedItem[] } {
  const channelTitle = tag(xml.split('<item>')[0] ?? '', 'title');
  const author = channelTitle?.match(/^Stories by (.+) on Medium$/)?.[1];
  const items: FeedItem[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const categories = [...block.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((c) => decode(c[1]));
    const parsed = itemSchema.safeParse({ title: tag(block, 'title'), link: tag(block, 'link'), pubDate: tag(block, 'pubDate'), categories });
    if (parsed.success) items.push(parsed.data);
  }
  return { author, items };
}

async function feed(handle: string) {
  const xml = await fetchText(`https://medium.com/feed/@${encodeURIComponent(handle)}`, { label: LABEL, allow404: true });
  if (xml === null) return null;
  if (!xml.includes('<rss')) return null;
  return parseFeed(xml);
}

export const medium: SourceAdapter = {
  id: 'medium',
  label: 'Medium',
  world: 'writing',
  noun: 'Medium writer',
  handlePattern: /^[A-Za-z0-9_.]{1,50}$/,
  normalize: (h) => h.trim().replace(/^@/, ''),
  profileUrl: (h) => `https://medium.com/@${h}`,

  async find(handle): Promise<Profile | null> {
    const f = await feed(handle);
    if (!f) return null;
    return { source: 'medium', handle, displayName: f.author, url: `https://medium.com/@${handle}`, summary: `${f.items.length} recent stories in feed` };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const f = await feed(handle);
    const acts: Activity[] = [];
    for (const it of f?.items ?? []) {
      const d = new Date(it.pubDate);
      if (Number.isNaN(d.getTime()) || d < from || d > to) continue;
      acts.push({ source: 'medium', type: 'post', at: d.toISOString(), title: it.title, url: it.link.split('?')[0], count: 1, tags: it.categories });
    }
    return { activities: acts, coverage: 'partial', note: `Medium shares only its latest stories, so this is at least ${acts.length}.` };
  },
};
