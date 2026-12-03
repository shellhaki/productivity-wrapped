import { fail, ok } from '@/lib/api';
import { getSession } from '@/lib/session';
import { canView, ensureResult, getWrap, isOwner, publicView } from '@/lib/wraps';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const session = await getSession();
  const w = await getWrap(id);
  // 404 either way: never reveal that someone else's private wrap exists.
  if (!w || !canView(w, session)) return fail(404, 'not_found', 'This Wrapped does not exist, has expired, or is private to the browser that made it.');
  const result = await ensureResult(w);
  return ok(publicView(w, isOwner(w, session), result));
}
