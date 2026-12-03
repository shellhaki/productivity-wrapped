import { ImageResponse } from 'next/og';
import { fail } from '@/lib/api';
import { MONTHS } from '@/lib/metrics';
import { getSession } from '@/lib/session';
import { canView, ensureResult, getWrap } from '@/lib/wraps';

const SIZES = { story: { width: 1080, height: 1920 }, wide: { width: 1200, height: 630 } } as const;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const format = new URL(req.url).searchParams.get('format') === 'story' ? 'story' : 'wide';
  const w = await getWrap(id);
  if (!w || !canView(w, await getSession())) return fail(404, 'not_found', 'Not found.');
  const r = await ensureResult(w);
  if (!r) return fail(409, 'not_ready', 'Still loading.');
  const { width, height } = SIZES[format];
  const tall = format === 'story';
  const st = r.stats;
  const score = r.score.kind === 'score' ? `${r.score.score} · ${r.score.grade}` : '—';
  const rows: [string, string][] = [
    ['Public moves', st.total.toLocaleString('en-US')],
    ['Active days', String(st.activeDays)],
    ['Best month', st.bestMonth ? MONTHS[st.bestMonth.month] : '—'],
    ['Public output score', score],
  ];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'linear-gradient(160deg, #000 0%, #071233 60%, #0b1f5c 100%)', color: '#fff', padding: tall ? 96 : 64, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: tall ? 40 : 28, color: '#7CFFB2', letterSpacing: 4 }}>PRODUCTIVITY WRAPPED 2026</div>
          <div style={{ fontSize: tall ? 120 : 76, fontWeight: 800, marginTop: 24, lineHeight: 1 }}>{r.name}</div>
          <div style={{ fontSize: tall ? 64 : 40, color: '#FF6B9A', marginTop: 24 }}>{r.archetype.name}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: tall ? 'column' : 'row', gap: tall ? 48 : 40 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: tall ? 36 : 22, color: '#9fb3ff' }}>{k}</div>
              <div style={{ fontSize: tall ? 96 : 52, fontWeight: 800 }}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: tall ? 30 : 20, color: '#9fb3ff' }}>Public data only. Activity is not the same as value.</div>
      </div>
    ),
    { width, height },
  );
}
