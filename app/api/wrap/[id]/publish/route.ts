import { z } from 'zod';
import { body, fail, ok } from '@/lib/api';
import { eligibility } from '@/lib/claims';
import { sql } from '@/lib/db';
import { getSession } from '@/lib/session';
import { isSourceId } from '@/lib/sources';
import type { SourceId } from '@/lib/types';
import { getWrap, isOwner } from '@/lib/wraps';

const schema = z.object({ public: z.boolean(), drop: z.array(z.string()).max(10).optional() }).strict();

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const session = await getSession();
  const w = await getWrap(id);
  if (!w || !isOwner(w, session)) return fail(404, 'not_found', 'This Wrapped does not exist or is not yours.');
  if (!b.data.public) {
    await sql(`update wraps set public = false where id = $1`, [id]);
    return ok({ public: false });
  }
  if (!w.claimed) return fail(403, 'not_claimed', 'Claim this Wrapped before making it public.');

  const drop = (b.data.drop ?? []).filter(isSourceId) as SourceId[];
  if (drop.length) {
    const handles = { ...w.handles };
    for (const s of drop) delete handles[s];
    if (!Object.keys(handles).length) return fail(400, 'no_sources', 'Keep at least one source.');
    // Remove the dropped sources and their data, and rebuild the result from what is left.
    await sql(
      `update wraps set handles = $2::jsonb, stats = jsonb_set(coalesce(stats, '{}'::jsonb) - 'result', '{sources}', coalesce(stats->'sources', '{}'::jsonb) - $3::text[]) where id = $1`,
      [id, JSON.stringify(handles), drop],
    );
    w.handles = handles;
  }
  const elig = await eligibility(id, w.handles);
  const unproven = (Object.keys(elig) as SourceId[]).filter((s) => elig[s] === 'unproven');
  if (unproven.length) {
    return fail(409, 'unproven_sources', 'Some sources are not proven to be yours. Claim them, link them from your claimed profile, or leave them out.', { unproven, eligibility: elig });
  }
  await sql(`update wraps set public = true where id = $1 and claimed`, [id]);
  return ok({ public: true, eligibility: elig });
}
