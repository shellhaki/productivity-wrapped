import { MONTHS } from './metrics';
import { SOURCE_LABELS } from './story';
import type { WrapResult } from './build';
import type { SourceId } from './types';

const fmt = (n: number) => n.toLocaleString('en-US');

const ROUTE_WORDS = new Set(['w', 'vs', 'apps', 'find', 'claim', 'remove', 'privacy', 'summary']);

/** A wrap ID typed or pasted as a full URL, or null when it cannot be one.
 *  Takes the last path segment that looks like an ID and is not an app route
 *  word, so /w/[id]/summary links resolve to the wrap. */
export function parseOpponent(input: string): string | null {
  const segs = input.trim().split('/').filter(Boolean).reverse();
  return segs.find((s) => !ROUTE_WORDS.has(s) && /^[A-Za-z0-9_-]{6,40}$/.test(s)) ?? null;
}

export type VsRow = { label: string; a: string; b: string; winner: 'a' | 'b' | null };

const num = (r: WrapResult, f: (r: WrapResult) => number | null): [string, number | null] => {
  const v = f(r);
  return [v === null ? '—' : fmt(v), v];
};

/** Every row for the vs table: headline stats, then one row per source either side touches. */
export function compareRows(x: WrapResult, y: WrapResult): VsRow[] {
  const win = (a: number | null, b: number | null): VsRow['winner'] =>
    a === null || b === null || a === b ? null : a > b ? 'a' : 'b';
  const rows: VsRow[] = [];
  const stat = (label: string, fa: [string, number | null], fb: [string, number | null]): void => {
    rows.push({ label, a: fa[0], b: fb[0], winner: win(fa[1], fb[1]) });
  };
  stat('Public moves', num(x, (r) => r.stats.total), num(y, (r) => r.stats.total));
  stat('Active days', num(x, (r) => r.stats.activeDays), num(y, (r) => r.stats.activeDays));
  stat('Active weeks', num(x, (r) => r.stats.activeWeeks), num(y, (r) => r.stats.activeWeeks));
  stat(
    'Longest streak',
    [x.stats.longestStreak ? `${fmt(x.stats.longestStreak.days)} days` : '—', x.stats.longestStreak?.days ?? null],
    [y.stats.longestStreak ? `${fmt(y.stats.longestStreak.days)} days` : '—', y.stats.longestStreak?.days ?? null],
  );
  rows.push({
    label: 'Best month',
    a: x.stats.bestMonth ? MONTHS[x.stats.bestMonth.month] : '—',
    b: y.stats.bestMonth ? MONTHS[y.stats.bestMonth.month] : '—',
    winner: null,
  });
  rows.push({ label: 'Archetype', a: x.archetype.name, b: y.archetype.name, winner: null });
  const sx = x.score.kind === 'score' ? x.score.score : null;
  const sy = y.score.kind === 'score' ? y.score.score : null;
  rows.push({
    label: 'Public output score',
    a: sx === null ? 'not enough data' : `${sx} ${x.score.kind === 'score' ? x.score.grade : ''}`.trim(),
    b: sy === null ? 'not enough data' : `${sy} ${y.score.kind === 'score' ? y.score.grade : ''}`.trim(),
    winner: win(sx, sy),
  });
  const sources = [...new Set<SourceId>([...x.stats.sources, ...y.stats.sources])];
  for (const s of sources) {
    const ca = x.stats.bySource[s] ?? null;
    const cb = y.stats.bySource[s] ?? null;
    rows.push({ label: SOURCE_LABELS[s], a: ca === null ? '—' : fmt(ca), b: cb === null ? '—' : fmt(cb), winner: win(ca, cb) });
  }
  return rows;
}
