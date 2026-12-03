import { getWrap, ensureResult } from '@/lib/wraps';

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** README badge: public wraps only. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const w = await getWrap(id);
  if (!w || !w.claimed || !w.public) return new Response('Not found', { status: 404 });
  const r = await ensureResult(w);
  const right = r?.score.kind === 'score' ? `${r.score.score} ${r.score.grade}` : 'n/a';
  const left = 'public output 2026';
  const lw = left.length * 7 + 12;
  const rw = right.length * 8 + 12;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="20" role="img" aria-label="${esc(left)}: ${esc(right)}">
<rect width="${lw}" height="20" fill="#0b1f5c"/><rect x="${lw}" width="${rw}" height="20" fill="#7CFFB2"/>
<g font-family="Verdana,DejaVu Sans,sans-serif" font-size="11"><text x="6" y="14" fill="#fff">${esc(left)}</text><text x="${lw + 6}" y="14" fill="#000">${esc(right)}</text></g></svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' } });
}
