import { ImageResponse } from 'next/og';
import { fail } from '@/lib/api';
import { MONTHS } from '@/lib/metrics';
import { getSession } from '@/lib/session';
import { sharePalette, shareStyle } from '@/lib/shareStyles';
import { slideContent } from '@/lib/slideContent';
import type { Slide } from '@/lib/story';
import { canView, ensureResult, getWrap } from '@/lib/wraps';
import { ShareCardArt } from '@/components/ShareCardArt';

const SIZES = { story: { width: 1080, height: 1920 }, wide: { width: 1200, height: 630 } } as const;

function HeatGrid({ s }: { s: Extract<Slide, { kind: 'heatmap' }> }) {
  const DAY = 86_400_000;
  const start = Date.parse(`${s.from}T00:00:00Z`);
  const end = Date.parse(`${s.to}T00:00:00Z`);
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  const values = Object.values(s.daily).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))] ?? 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (v: number) => (v <= 0 ? 0 : v <= cuts[0] ? 1 : v <= cuts[1] ? 2 : v <= cuts[2] ? 3 : 4);
  const cells: number[] = [];
  for (let t = start, i = offset; t <= end; t += DAY, i++) {
    const v = s.daily[new Date(t).toISOString().slice(0, 10)] ?? 0;
    cells.push(level(v));
  }
  const cols = Math.ceil(cells.length / 7);
  const size = Math.min(16, Math.floor(860 / cols));
  const op = [0.14, 0.4, 0.62, 0.85, 1];
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', width: cols * (size + 3), gap: 3 }}>
      {cells.map((l, i) => (
        <div key={i} style={{ width: size, height: size, borderRadius: 3, background: l ? s.accent : '#eef2ff', opacity: op[l] }} />
      ))}
    </div>
  );
}

function WeekBars({ s, tall }: { s: Extract<Slide, { kind: 'weekday' }>; tall: boolean }) {
  const max = Math.max(...s.weekday, 1);
  const top = s.weekday.indexOf(max);
  const H = tall ? 380 : 170;
  const names = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', height: H + 40 }}>
      {s.weekday.map((v, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ width: tall ? 64 : 40, height: Math.max(6, (v / max) * H), borderRadius: 6, background: i === top ? s.accent : 'rgba(255,255,255,0.2)' }} />
          <div style={{ fontSize: tall ? 28 : 18, color: '#9fb3ff' }}>{names[i]}</div>
        </div>
      ))}
    </div>
  );
}

function LangRows({ s, tall }: { s: Extract<Slide, { kind: 'languages' }>; tall: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 28 : 14, width: '100%' }}>
      {s.languages.slice(0, 5).map((l) => (
        <div key={l.name} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: tall ? 40 : 24, fontWeight: 700 }}>
            <span>{l.name}</span>
            <span>{Math.round(l.share * 100)}%</span>
          </div>
          <div style={{ height: tall ? 12 : 8, borderRadius: 99, background: 'rgba(255,255,255,0.1)' }}>
            <div style={{ width: `${Math.max(2, l.share * 100)}%`, height: '100%', borderRadius: 99, background: s.accent }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const format = url.searchParams.get('format') === 'story' ? 'story' : 'wide';
  const w = await getWrap(id);
  if (!w || !canView(w, await getSession())) return fail(404, 'not_found', 'Not found.');
  const r = await ensureResult(w);
  if (!r) return fail(409, 'not_ready', 'Still loading.');
  const { width, height } = SIZES[format];
  const tall = format === 'story';
  const pad = tall ? 96 : 64;

  const slideParam = url.searchParams.get('slide');
  const styleParam = url.searchParams.get('style');
  if (styleParam !== null) {
    const st = shareStyle(styleParam);
    const pal = sharePalette(url.searchParams.get('palette'));
    return new ImageResponse(<ShareCardArt result={r} style={st.id} palette={pal} tall={tall} />, { width, height });
  }
  if (slideParam !== null) {
    const n = Number(slideParam);
    const slides = r.slides;
    if (!Number.isInteger(n) || n < 0 || n >= slides.length) return fail(404, 'not_found', 'No such slide.');
    const s = slides[n];
    const c = slideContent(s, r.name);
    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: `radial-gradient(100% 80% at 80% 0%, ${s.accent}38 0%, transparent 55%), linear-gradient(160deg, #04070d 0%, #070d1a 60%, #0b1f5c 100%)`, color: '#eef2ff', padding: pad, fontFamily: 'sans-serif' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: tall ? 30 : 20, color: '#9fb3ff', fontFamily: 'monospace' }}>
            <span>WRAPPED 2026</span>
            <span>{`${n + 1} / ${slides.length}`}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 32 : 16 }}>
            <div style={{ fontSize: tall ? 40 : 26, color: s.accent, letterSpacing: 4 }}>{c.title}</div>
            <div style={{ fontSize: tall ? 150 : 84, fontWeight: 800, lineHeight: 1 }}>{c.big}</div>
            {s.kind === 'heatmap' ? <HeatGrid s={s} /> : null}
            {s.kind === 'weekday' ? <WeekBars s={s} tall={tall} /> : null}
            {s.kind === 'languages' ? <LangRows s={s} tall={tall} /> : null}
            {s.kind !== 'heatmap' && s.kind !== 'weekday' && s.kind !== 'languages' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 20 : 10 }}>
                {c.lines.map((l) => (
                  <div key={l} style={{ fontSize: tall ? 44 : 28, color: '#eef2ff' }}>{l}</div>
                ))}
              </div>
            )}
          </div>
          <div style={{ fontSize: tall ? 30 : 20, color: '#9fb3ff' }}>{`Public data only · ${r.name}`}</div>
        </div>
      ),
      { width, height },
    );
  }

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
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'linear-gradient(160deg, #04070d 0%, #070d1a 60%, #0b1f5c 100%)', color: '#eef2ff', padding: tall ? 96 : 64, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: tall ? 40 : 28, color: '#39d353', letterSpacing: 4 }}>PRODUCTIVITY WRAPPED 2026</div>
          <div style={{ fontSize: tall ? 120 : 76, fontWeight: 800, marginTop: 24, lineHeight: 1 }}>{r.name}</div>
          <div style={{ fontSize: tall ? 64 : 40, color: '#ff3d81', marginTop: 24 }}>{r.archetype.name}</div>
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
