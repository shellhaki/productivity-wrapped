import { z } from 'zod';
import { fetchJson, mapLimit } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

const LABEL = 'npm';
const MAX_PACKAGES = 40;

const searchSchema = z.object({
  total: z.number(),
  objects: z.array(
    z.object({
      package: z.object({
        name: z.string(),
        date: z.string().optional(),
        maintainers: z.array(z.object({ username: z.string() })).optional().default([]),
      }),
    }),
  ),
});
const packumentSchema = z.object({ time: z.record(z.string(), z.string()).optional().default({}) });
const pointSchema = z.object({ downloads: z.number() });

function pkgPath(name: string) {
  return name.startsWith('@') ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name);
}

async function maintained(handle: string) {
  const data = await fetchJson(`https://registry.npmjs.org/-/v1/search?text=maintainer:${encodeURIComponent(handle)}&size=250`, searchSchema, { label: LABEL });
  const mine = (data?.objects ?? []).filter((o) => o.package.maintainers.some((m) => m.username.toLowerCase() === handle.toLowerCase()));
  return { packages: mine.map((o) => o.package), total: data?.total ?? 0 };
}

export const npm: SourceAdapter = {
  id: 'npm',
  label: 'npm',
  world: 'code',
  noun: 'npm maintainer',
  handlePattern: /^[a-z0-9][a-z0-9._-]{0,213}$/,
  normalize: (h) => h.trim().replace(/^[@~]/, '').toLowerCase(),
  profileUrl: (h) => `https://www.npmjs.com/~${h}`,

  async find(handle): Promise<Profile | null> {
    const { packages } = await maintained(handle);
    if (!packages.length) return null;
    return { source: 'npm', handle, url: `https://www.npmjs.com/~${handle}`, summary: `maintains ${packages.length}${packages.length >= 250 ? '+' : ''} packages` };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const { packages } = await maintained(handle);
    // Only packages published to during the year can have releases in it.
    const recent = packages.filter((p) => !p.date || new Date(p.date) >= from).slice(0, MAX_PACKAGES);
    const fromDay = from.toISOString().slice(0, 10);
    const toDay = to.toISOString().slice(0, 10);
    const acts: Activity[] = [];
    let downloads = 0;
    let failed = 0;
    await mapLimit(recent, 6, async (p) => {
      try {
        const [doc, dl] = await Promise.all([
          fetchJson(`https://registry.npmjs.org/${pkgPath(p.name)}`, packumentSchema, { label: LABEL, timeoutMs: 15_000, allow404: true }),
          fetchJson(`https://api.npmjs.org/downloads/point/${fromDay}:${toDay}/${p.name}`, pointSchema, { label: LABEL, allow404: true }),
        ]);
        let releases = 0;
        for (const [version, at] of Object.entries(doc?.time ?? {})) {
          if (version === 'created' || version === 'modified') continue;
          const d = new Date(at);
          if (d < from || d > to) continue;
          releases++;
          acts.push({ source: 'npm', type: 'release', at, title: `${p.name}@${version}`, url: `https://www.npmjs.com/package/${p.name}/v/${version}`, count: 1 });
        }
        const n = dl?.downloads ?? 0;
        downloads += n;
        acts.push({ source: 'npm', type: 'repo', at: toDay, title: p.name, url: `https://www.npmjs.com/package/${p.name}`, count: 0, metrics: { downloads: n, releases }, tags: ['detail', 'package'] });
      } catch {
        failed++;
      }
    });
    const notes: string[] = [];
    if (packages.length >= 250) notes.push('Reads the first 250 packages this maintainer has.');
    if (packages.filter((p) => !p.date || new Date(p.date) >= from).length > MAX_PACKAGES) notes.push(`Reads the ${MAX_PACKAGES} most relevant packages.`);
    if (failed) notes.push(`${failed} packages could not be read.`);
    return { activities: acts, coverage: notes.length ? 'partial' : 'full', note: notes.join(' ') || undefined, totals: { downloads, packages: packages.length } };
  },
};
