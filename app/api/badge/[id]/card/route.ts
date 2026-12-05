import { MONTHS } from '@/lib/metrics';
import { ensureResult, getWrap } from '@/lib/wraps';

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const num = (n: number) => n.toLocaleString('en-US');

/** README stat card: public wraps only. Embed with [![...](.../card)](.../summary). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const w = await getWrap(id);
  if (!w || !w.claimed || !w.public) return new Response('Not found', { status: 404 });
  const r = await ensureResult(w);
  if (!r) return new Response('Not ready', { status: 409 });
  const st = r.stats;
  const score = r.score.kind === 'score' ? `${r.score.score}` : '—';
  const grade = r.score.kind === 'score' ? r.score.grade : '';
  const name = r.name.length > 24 ? `${r.name.slice(0, 23)}…` : r.name;
  const rows: Array<[string, string]> = [
    ['Public moves', num(st.total)],
    ['Active days', num(st.activeDays)],
    ['Best month', st.bestMonth ? MONTHS[st.bestMonth.month].slice(0, 3) : '—'],
    ['Day streak', st.longestStreak ? `${st.longestStreak.days}d` : '—'],
  ];
  const langs = (st.github?.languages ?? []).slice(0, 4);
  const rowY = (i: number) => 208 + i * 30;
  const langY = 208 + rows.length * 30 + 8;

  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" role="img" aria-label="${esc(name)} public output 2026">
<rect width="640" height="360" rx="16" fill="#070d1a"/><rect x="1" y="1" width="638" height="358" rx="15" fill="none" stroke="#14243f" stroke-width="2"/>
<text x="32" y="44" font-family="monospace" font-size="14" letter-spacing="3" fill="#9fb3ff">PRODUCTIVITY WRAPPED 2026</text>
<text x="30" y="118" font-family="Verdana,DejaVu Sans,sans-serif" font-size="52" font-weight="bold" fill="#eef2ff">${esc(name)}</text>
<text x="32" y="168" font-family="Verdana,DejaVu Sans,sans-serif" font-size="22" fill="#9fb3ff">public output <tspan font-size="40" font-weight="bold" fill="#39d353">${esc(score)}</tspan> <tspan font-size="28" font-weight="bold" fill="#39d353">${esc(grade)}</tspan></text>
${rows.map(([k, v], i) => `<text x="32" y="${rowY(i)}" font-family="Verdana,DejaVu Sans,sans-serif" font-size="17" fill="#9fb3ff">${esc(k)}</text><text x="300" y="${rowY(i)}" font-family="monospace" font-size="17" font-weight="bold" fill="#eef2ff" text-anchor="end">${esc(v)}</text>`).join('')}
<text x="340" y="${langY}" font-family="monospace" font-size="14" letter-spacing="2" fill="#9fb3ff">TOP LANGUAGES</text>
${langs.map((l, i) => `<text x="340" y="${langY + 26 + i * 26}" font-family="Verdana,DejaVu Sans,sans-serif" font-size="15" fill="#eef2ff">${esc(l.name.length > 14 ? `${l.name.slice(0, 13)}…` : l.name)}</text><rect x="470" y="${langY + 14 + i * 26}" width="120" height="8" rx="4" fill="#14243f"/><rect x="470" y="${langY + 14 + i * 26}" width="${Math.max(6, Math.round(l.share * 120))}" height="8" rx="4" fill="#39d353"/>`).join('')}
<text x="32" y="330" font-family="monospace" font-size="12" fill="#9fb3ff">public data only · activity is not the same as value</text>
</svg>`,
    { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' } },
  );
}
