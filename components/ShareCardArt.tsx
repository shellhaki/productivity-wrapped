import type { WrapResult } from '@/lib/build';
import { MONTHS, WEEKDAYS } from '@/lib/metrics';
import { YEAR } from '@/lib/range';
import { gridCells } from '@/lib/shareGrid';
import type { SharePalette, ShareStyleId } from '@/lib/shareStyles';

const fmt = (n: number) => n.toLocaleString('en-US');

function Head({ palette, tall, right }: { palette: SharePalette; tall: boolean; right: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: tall ? 16 : 10 }}>
        <div style={{ width: tall ? 34 : 24, height: tall ? 34 : 24, borderRadius: 8, background: palette.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', color: palette.bg, fontSize: tall ? 20 : 14, fontWeight: 800 }}>#</div>
        <div style={{ fontFamily: 'monospace', fontSize: tall ? 24 : 16, letterSpacing: 3, fontWeight: 700 }}>{`MY ${YEAR}`}</div>
      </div>
      <div style={{ fontFamily: 'monospace', fontSize: tall ? 24 : 16, border: `2px solid ${palette.ink}`, borderRadius: 99, padding: tall ? '8px 20px' : '6px 14px', fontWeight: 700 }}>{right}</div>
    </div>
  );
}

function Foot({ tall, name }: { tall: boolean; name: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'monospace', fontSize: tall ? 22 : 15 }}>
      <span>{`@${name}`}</span>
      <span>{`${YEAR} EDITION`}</span>
    </div>
  );
}

/** Pure card artwork: no hooks, no client-only code, so the og route and previews share it. */
export function ShareCardArt({ result, style, palette, tall }: { result: WrapResult; style: ShareStyleId; palette: SharePalette; tall: boolean }) {
  const st = result.stats;
  const name = result.name.length > 18 ? `${result.name.slice(0, 17)}…` : result.name;
  const wrap: React.CSSProperties = {
    width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    background: palette.bg, color: palette.ink, padding: tall ? 72 : 48, fontFamily: 'sans-serif', overflow: 'hidden',
  };
  const grade = result.score.kind === 'score' ? result.score.grade : '—';
  const topDay = st.weekday.indexOf(Math.max(...st.weekday, 1));

  if (style === 'giant') {
    return (
      <div style={wrap}>
        <Head palette={palette} tall={tall} right={grade} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: tall ? 300 : 170, fontWeight: 900, lineHeight: 1, letterSpacing: -4 }}>{fmt(st.total)}</div>
          <div style={{ fontSize: tall ? 64 : 40, fontWeight: 800 }}>PUBLIC MOVES</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 12 : 8 }}>
          <div style={{ fontSize: tall ? 44 : 28, fontWeight: 700 }}>{`${result.archetype.name} · ${fmt(st.activeDays)} active days`}</div>
          <Foot tall={tall} name={name} />
        </div>
      </div>
    );
  }

  if (style === 'grid') {
    const cells = gridCells(st.daily, st.from, st.to);
    return (
      <div style={wrap}>
        <Head palette={palette} tall={tall} right={grade} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: tall ? 10 : 4 }}>
          {cells.map((v, i) => (
            <div key={i} style={{ width: tall ? 44 : 20, height: tall ? 44 : 20, borderRadius: 9, background: palette.ink, opacity: v === null ? 0 : v > 0 ? 1 : 0.18 }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 12 : 8 }}>
          <div style={{ fontSize: tall ? 72 : 44, fontWeight: 900 }}>{`${fmt(st.total)} MOVES`}</div>
          <Foot tall={tall} name={name} />
        </div>
      </div>
    );
  }

  if (style === 'minimal') {
    return (
      <div style={wrap}>
        <Head palette={palette} tall={tall} right={grade} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 16 : 10 }}>
          <div style={{ fontSize: tall ? 150 : 92, fontWeight: 900, lineHeight: 0.95, letterSpacing: -2 }}>{name}</div>
          <div style={{ fontSize: tall ? 56 : 34, fontWeight: 700 }}>{result.archetype.name}</div>
          <div style={{ fontSize: tall ? 40 : 26 }}>{result.score.kind === 'score' ? `Public output ${result.score.score} ${result.score.grade}` : 'Not enough public data'}</div>
        </div>
        <Foot tall={tall} name={name} />
      </div>
    );
  }

  if (style === 'languages') {
    const langs = st.github?.languages.slice(0, 5) ?? [];
    return (
      <div style={wrap}>
        <Head palette={palette} tall={tall} right={grade} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 28 : 16, width: '100%' }}>
          {langs.map((l) => (
            <div key={l.name} style={{ display: 'flex', flexDirection: 'column', gap: tall ? 10 : 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: tall ? 44 : 28, fontWeight: 800 }}>
                <span>{l.name}</span>
                <span>{`${Math.round(l.share * 100)}%`}</span>
              </div>
              <div style={{ height: tall ? 14 : 9, borderRadius: 99, background: palette.accent, opacity: 0.45 }}>
                <div style={{ width: `${Math.max(2, l.share * 100)}%`, height: '100%', borderRadius: 99, background: palette.ink }} />
              </div>
            </div>
          ))}
        </div>
        <Foot tall={tall} name={name} />
      </div>
    );
  }

  if (style === 'rhythm') {
    const rows: Array<[string, string]> = [
      ['BEST MONTH', st.bestMonth ? MONTHS[st.bestMonth.month].toUpperCase() : '—'],
      ['BEST DAY', WEEKDAYS[topDay].toUpperCase()],
      ['DAY STREAK', st.longestStreak ? `${st.longestStreak.days}` : '—'],
    ];
    return (
      <div style={wrap}>
        <Head palette={palette} tall={tall} right={grade} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 24 : 12 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontFamily: 'monospace', fontSize: tall ? 28 : 18, letterSpacing: 2 }}>{k}</span>
              <span style={{ fontSize: tall ? 96 : 56, fontWeight: 900 }}>{v}</span>
            </div>
          ))}
        </div>
        <Foot tall={tall} name={name} />
      </div>
    );
  }

  // poster (default)
  const langs = st.github?.languages.slice(0, 3) ?? [];
  return (
    <div style={wrap}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 20 : 12 }}>
        <Head palette={palette} tall={tall} right={grade} />
        <div style={{ borderTop: `3px dashed ${palette.ink}`, opacity: 0.9 }} />
        <div style={{ display: 'flex', gap: tall ? 48 : 28 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 10 : 6, flex: 1 }}>
            <div style={{ fontFamily: 'monospace', fontSize: tall ? 22 : 15, letterSpacing: 2, opacity: 0.75 }}>TOP LANGUAGES</div>
            {langs.map((l, i) => (
              <div key={l.name} style={{ fontSize: tall ? 40 : 26, fontWeight: 800 }}>{`${i + 1} ${l.name}`}</div>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: tall ? 10 : 6, flex: 1 }}>
            <div style={{ fontFamily: 'monospace', fontSize: tall ? 22 : 15, letterSpacing: 2, opacity: 0.75 }}>PEAK MOMENTS</div>
            <div style={{ fontSize: tall ? 40 : 26, fontWeight: 800 }}>{st.bestMonth ? MONTHS[st.bestMonth.month] : '—'}</div>
            <div style={{ fontSize: tall ? 24 : 16, opacity: 0.75 }}>Best month</div>
            <div style={{ fontSize: tall ? 40 : 26, fontWeight: 800 }}>{`${WEEKDAYS[topDay]}s`}</div>
            <div style={{ fontSize: tall ? 24 : 16, opacity: 0.75 }}>Best day</div>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {[
          ['COMMITS', fmt(st.total)],
          ['DAY STREAK', st.longestStreak ? String(st.longestStreak.days) : '—'],
          ['ACTIVE DAYS', fmt(st.activeDays)],
        ].map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: `2px solid ${palette.ink}`, padding: tall ? '18px 0' : '10px 0' }}>
            <span style={{ fontFamily: 'monospace', fontSize: tall ? 24 : 16, letterSpacing: 2 }}>{k}</span>
            <span style={{ fontSize: tall ? 84 : 48, fontWeight: 900 }}>{v}</span>
          </div>
        ))}
      </div>
      <Foot tall={tall} name={name} />
    </div>
  );
}

