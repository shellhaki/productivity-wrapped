import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJson } from '../http';
import type { Activity, FetchResult, Highlight, Profile, SourceAdapter } from '../types';

const LABEL = 'Wikipedia';
const API = 'https://en.wikipedia.org/w/api.php';

const usersSchema = z.object({
  query: z.object({ users: z.array(z.object({ name: z.string(), missing: z.boolean().optional(), invalid: z.boolean().optional(), editcount: z.number().optional() })) }),
});
const contribsSchema = z.object({
  continue: z.object({ uccontinue: z.string() }).passthrough().optional(),
  query: z.object({ usercontribs: z.array(z.object({ revid: z.number(), ns: z.number(), title: z.string(), timestamp: z.string(), sizediff: z.number().optional() })) }),
});

const wikiUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

async function getUser(handle: string) {
  const r = await fetchJson(`${API}?action=query&list=users&ususers=${encodeURIComponent(handle)}&usprop=editcount&format=json&formatversion=2&origin=*`, usersSchema, { label: LABEL });
  const u = r?.query.users[0];
  return u && !u.missing && !u.invalid ? u : null;
}

export const wikipedia: SourceAdapter = {
  id: 'wikipedia',
  label: 'Wikipedia',
  world: 'knowledge',
  noun: 'Wikipedia username',
  handlePattern: /^[A-Za-z0-9 _.'-]{1,85}$/,
  normalize: (h) => {
    const t = h.trim().replace(/^@/, '').replace(/_/g, ' ').replace(/\s+/g, ' ');
    return t ? t[0].toUpperCase() + t.slice(1) : t;
  },
  profileUrl: (h) => wikiUrl(`User:${h}`),

  async find(handle): Promise<Profile | null> {
    const u = await getUser(handle);
    if (!u) return null;
    return { source: 'wikipedia', handle: u.name, url: wikiUrl(`User:${u.name}`), summary: `${(u.editcount ?? 0).toLocaleString('en-US')} edits on English Wikipedia, all-time` };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const u = await getUser(handle);
    if (!u) throw new SourceError('not_found', `No English Wikipedia user called ${handle}.`);
    const acts: Activity[] = [];
    let cont: string | undefined;
    let complete = false;
    for (let page = 0; page < 20; page++) {
      const url = `${API}?action=query&list=usercontribs&ucuser=${encodeURIComponent(u.name)}&uclimit=500&ucprop=ids|title|timestamp|sizediff&ucstart=${to.toISOString()}&ucend=${from.toISOString()}&format=json&formatversion=2&origin=*${cont ? `&uccontinue=${encodeURIComponent(cont)}` : ''}`;
      const r = await fetchJson(url, contribsSchema, { label: LABEL, timeoutMs: 15_000 });
      for (const c of r?.query.usercontribs ?? []) {
        acts.push({
          source: 'wikipedia', type: 'edit', at: c.timestamp, title: c.title, url: `https://en.wikipedia.org/w/index.php?diff=${c.revid}`, count: 1,
          metrics: { bytes: c.sizediff ?? 0 }, tags: c.ns === 0 ? ['article'] : undefined,
        });
      }
      cont = r?.continue?.uccontinue;
      if (!cont) { complete = true; break; }
    }
    return {
      activities: acts, coverage: complete ? 'full' : 'partial',
      note: complete ? 'English Wikipedia only.' : 'English Wikipedia only, newest 10,000 edits.',
      highlights: wikiHighlights(acts),
    };
  },
};

export function wikiHighlights(acts: Activity[]): Highlight[] {
  if (!acts.length) return [];
  const out: Highlight[] = [];
  const added = acts.reduce((s, a) => s + Math.max(0, a.metrics?.bytes ?? 0), 0);
  out.push({ id: 'wikipedia_edits', source: 'wikipedia', kind: 'stat', eyebrow: 'Edits to the sum of human knowledge', weight: 60, value: acts.length, unit: acts.length === 1 ? 'edit' : 'edits', sub: added ? `${added.toLocaleString('en-US')} bytes added` : undefined });
  const pages = new Map<string, number>();
  for (const a of acts) if (a.tags?.includes('article') && a.title) pages.set(a.title, (pages.get(a.title) ?? 0) + 1);
  const top = [...pages.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  if (top.length) out.push({ id: 'wikipedia_pages', source: 'wikipedia', kind: 'list', eyebrow: 'Articles you kept coming back to', weight: 70, title: 'Most-edited articles', items: top.map(([name, n]) => ({ name, value: n, sub: `${n} edits`, url: wikiUrl(name) })) });
  return out;
}
