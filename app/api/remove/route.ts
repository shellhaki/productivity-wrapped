import { z } from 'zod';
import { body, fail, ok, rateLimit, tooMany } from '@/lib/api';
import { newCode, proofFor } from '@/lib/claims';
import { sql, tx } from '@/lib/db';
import { SourceError } from '@/lib/errors';
import { ADAPTERS, cleanHandle, isClaimSource, linksTo } from '@/lib/sources';
import { YEAR } from '@/lib/range';
import { SOURCE_IDS, type SourceId } from '@/lib/types';

const schema = z.object({ step: z.enum(['start', 'verify']), source: z.string(), handle: z.string().max(100) }).strict();

/** Extract handles of other sources from profile links, for removing those too. */
function linkedHandles(links: string[]): { source: SourceId; handle: string }[] {
  const out: { source: SourceId; handle: string }[] = [];
  const pats: [SourceId, RegExp][] = [
    ['github', /github\.com\/([A-Za-z0-9-]+)\/?$/i], ['dev', /dev\.to\/([A-Za-z0-9_]+)\/?$/i], ['medium', /medium\.com\/@([A-Za-z0-9_.]+)/i],
    ['npm', /npmjs\.com\/~([a-z0-9._-]+)/i], ['hn', /news\.ycombinator\.com\/user\?id=([A-Za-z0-9_-]+)/i],
    ['codeforces', /codeforces\.com\/profile\/([A-Za-z0-9_.-]+)/i], ['leetcode', /leetcode\.com\/(?:u\/)?([A-Za-z0-9_-]+)\/?$/i],
  ];
  for (const l of links) for (const [s, p] of pats) {
    const m = l.match(p);
    if (m && linksTo(s, m[1], [l])) out.push({ source: s, handle: m[1].toLowerCase() });
  }
  return out;
}

export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const { step, source } = b.data;
  if (!isClaimSource(source)) return fail(400, 'unsupported', 'Prove ownership with your GitHub or DEV profile.');
  const handle = cleanHandle(source, b.data.handle)?.toLowerCase();
  if (!handle) return fail(400, 'invalid_handle', `That can't be a ${ADAPTERS[source].noun} name.`);
  if (!(await rateLimit(req, 'remove', 20, 600))) return tooMany();

  if (step === 'start') {
    const rows = await sql<{ code: string }>(
      `insert into removals(source, handle, code) values ($1, $2, $3)
       on conflict (source, handle) do update set code = case when removals.created_at < now() - interval '1 hour' then excluded.code else removals.code end,
         created_at = case when removals.created_at < now() - interval '1 hour' then now() else removals.created_at end
       returning code`,
      [source, handle, newCode()],
    );
    return ok({ code: rows[0].code });
  }

  const rows = await sql<{ code: string }>(`select code from removals where source = $1 and handle = $2 and created_at > now() - interval '1 hour'`, [source, handle]);
  if (!rows[0]) return fail(400, 'no_code', 'Start again to get a fresh code (codes last an hour).');
  let proof;
  try {
    proof = await proofFor(source, handle);
  } catch (e) {
    return fail(503, 'source_down', e instanceof SourceError ? e.message : 'Could not read your profile right now.');
  }
  if (!proof || !proof.bio.includes(rows[0].code)) return ok({ removed: false, message: `We could not find ${rows[0].code} in your bio yet.` });

  const targets = [{ source: source as SourceId, handle }, ...linkedHandles(proof.links)];
  await tx(async (q) => {
    for (const t of targets) {
      await q(`insert into blocked(source, handle) values ($1, $2) on conflict do nothing`, [t.source, t.handle]);
      await q(`delete from wraps where lower(handles->>$1) = $2`, [t.source, t.handle]);
      await q(`delete from source_cache where key = any($1::text[])`, [[`find:${t.source}:${t.handle}`, `year:${YEAR}:${t.source}:${t.handle}`]]);
    }
    await q(`delete from removals where source = $1 and handle = $2`, [source, handle]);
  });
  return ok({ removed: true, blocked: targets.filter((t) => SOURCE_IDS.includes(t.source)).map((t) => `${ADAPTERS[t.source].label}: ${t.handle}`) });
}
