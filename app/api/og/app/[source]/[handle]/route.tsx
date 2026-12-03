import { ImageResponse } from 'next/og';
import { fail, rateLimit, tooMany } from '@/lib/api';
import { buildAppResult } from '@/lib/build';
import { MONTHS } from '@/lib/metrics';
import { yearRange } from '@/lib/range';
import { fetchSource, isBlocked } from '@/lib/run';
import { ADAPTERS, cleanHandle, isSourceId, sourceEnabled } from '@/lib/sources';

/** 1200x630 card for a single-app wrap. Reads only the 6-hour source cache or the public source. */
export async function GET(req: Request, ctx: { params: Promise<{ source: string; handle: string }> }) {
  const p = await ctx.params;
  if (!isSourceId(p.source) || !sourceEnabled(p.source)) return fail(404, 'not_found', 'Unknown app.');
  const handle = cleanHandle(p.source, decodeURIComponent(p.handle));
  if (!handle || (await isBlocked(p.source, handle))) return fail(404, 'not_found', 'Not found.');
  if (!(await rateLimit(req, 'card', 60, 600))) return tooMany();
  const rec = await fetchSource(p.source, handle);
  if (rec.status !== 'ok' || !rec.result) return fail(503, rec.status, rec.message ?? 'Source failed.');
  const { stats } = buildAppResult(p.source, handle, rec.result, 'UTC', yearRange().to);
  const label = ADAPTERS[p.source].label;
  const partial = rec.result.coverage === 'partial';
  const rows: [string, string][] = [
    [partial ? 'At least' : 'Public moves', stats.total.toLocaleString('en-US')],
    ['Active days', String(stats.activeDays)],
    ['Best month', stats.bestMonth ? MONTHS[stats.bestMonth.month] : '—'],
  ];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'linear-gradient(160deg, #000 0%, #071233 60%, #0b1f5c 100%)', color: '#fff', padding: 64, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 28, color: '#7CFFB2', letterSpacing: 4 }}>{`${label.toUpperCase()} WRAPPED 2026`}</div>
          <div style={{ fontSize: 80, fontWeight: 800, marginTop: 20 }}>{handle}</div>
        </div>
        <div style={{ display: 'flex', gap: 56 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 24, color: '#9fb3ff' }}>{k}</div>
              <div style={{ fontSize: 60, fontWeight: 800 }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'x-robots-tag': 'noindex' } },
  );
}
