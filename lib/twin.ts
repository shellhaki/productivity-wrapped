import { MONTHS, WEEKDAYS, type Stats } from './metrics';

export type TwinVector = {
  weekday: number[]; // 7
  monthly: number[]; // 12, months after the elapsed ones are 0
  mix: number[]; // commit, pr, review, issue, post, solve
  languages: Record<string, number>;
  consistency: number; // active weeks / weeks elapsed
};

export const TWIN_MIN_ACTIVE_DAYS = 20;
export const TWIN_THRESHOLD = 0.7;
const MIX_NAMES = ['commits', 'pull requests', 'reviews', 'issues', 'posts', 'solves'];

export function twinVector(st: Stats): TwinVector {
  const languages: Record<string, number> = {};
  for (const l of st.github?.languages ?? []) languages[l.name] = l.share;
  return {
    weekday: [...st.weekday],
    monthly: [...st.monthly],
    mix: [...st.mix],
    languages,
    consistency: st.weeksElapsed ? Math.min(1, st.activeWeeks / st.weeksElapsed) : 0,
  };
}

function normalize(v: number[]): number[] | null {
  const sum = v.reduce((a, b) => a + Math.max(0, b), 0);
  if (!(sum > 0)) return null;
  return v.map((x) => Math.max(0, x) / sum);
}

/** Jensen-Shannon divergence, base 2, so it lies in [0, 1]. Null when either side is empty. */
export function jsd(a: number[], b: number[]): number | null {
  const p = normalize(a);
  const q = normalize(b);
  if (!p || !q || p.length !== q.length) return null;
  let d = 0;
  for (let i = 0; i < p.length; i++) {
    const m = (p[i] + q[i]) / 2;
    if (p[i] > 0) d += 0.5 * p[i] * Math.log2(p[i] / m);
    if (q[i] > 0) d += 0.5 * q[i] * Math.log2(q[i] / m);
  }
  return Math.min(1, Math.max(0, d));
}

export function cosine(a: Record<string, number>, b: Record<string, number>): number | null {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot = 0, na = 0, nb = 0;
  for (const k of keys) {
    const x = a[k] ?? 0, y = b[k] ?? 0;
    dot += x * y; na += x * x; nb += y * y;
  }
  if (!(na > 0) || !(nb > 0)) return null;
  return dot / Math.sqrt(na * nb);
}

export type Similarity = { sim: number; parts: Record<string, number> };

const WEIGHTS = { weekday: 0.3, monthly: 0.2, mix: 0.2, languages: 0.2, consistency: 0.1 } as const;

/** monthsElapsed: compare only the months both have lived through. */
export function similarity(a: TwinVector, b: TwinVector, monthsElapsed: number): Similarity | null {
  const parts: Record<string, number> = {};
  const w = jsd(a.weekday, b.weekday);
  if (w !== null) parts.weekday = 1 - w;
  const m = jsd(a.monthly.slice(0, monthsElapsed), b.monthly.slice(0, monthsElapsed));
  if (m !== null) parts.monthly = 1 - m;
  const x = jsd(a.mix, b.mix);
  if (x !== null) parts.mix = 1 - x;
  const l = cosine(a.languages, b.languages);
  if (l !== null) parts.languages = l;
  parts.consistency = 1 - Math.abs(a.consistency - b.consistency);
  let wsum = 0, total = 0;
  for (const [k, v] of Object.entries(parts)) {
    const wk = WEIGHTS[k as keyof typeof WEIGHTS];
    wsum += wk;
    total += wk * v;
  }
  if (!(wsum > 0)) return null;
  return { sim: total / wsum, parts };
}

export function tier(sim: number): 'strong' | 'good' | null {
  if (sim >= 0.85) return 'strong';
  if (sim >= TWIN_THRESHOLD) return 'good';
  return null;
}

const argmax = (v: number[]) => v.reduce((best, x, i) => (x > v[best] ? i : best), 0);

/** Three plain reasons, from the parts that matched best. */
export function reasons(a: TwinVector, b: TwinVector, s: Similarity): string[] {
  const phrases: Record<string, () => string> = {
    weekday: () => {
      const da = argmax(a.weekday), db = argmax(b.weekday);
      return da === db ? `You both peak on ${WEEKDAYS[da]}s.` : `Your weekly rhythms line up closely.`;
    },
    monthly: () => {
      const ma = argmax(a.monthly), mb = argmax(b.monthly);
      return ma === mb ? `You both had your busiest month in ${MONTHS[ma]}.` : `Your busy and quiet months rise and fall together.`;
    },
    mix: () => `Your work is mostly ${MIX_NAMES[argmax(a.mix)]}, and so is theirs.`,
    languages: () => {
      const shared = Object.keys(a.languages).filter((k) => b.languages[k]).sort((x, y) => (b.languages[y] + a.languages[y]) - (b.languages[x] + a.languages[x]));
      return shared.length ? `You both write ${shared.slice(0, 2).join(' and ')}.` : `Your language mix is alike.`;
    },
    consistency: () => `You show up about as often as each other.`,
  };
  return Object.entries(s.parts)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map(([k]) => phrases[k]());
}

export type Candidate = { wrapId: string; vector: TwinVector };

/** Best match at or above the threshold, never the user themselves. */
export function bestTwin(self: { wrapId: string; vector: TwinVector }, pool: Candidate[], monthsElapsed: number) {
  let best: { wrapId: string; sim: Similarity } | null = null;
  for (const c of pool) {
    if (c.wrapId === self.wrapId) continue;
    const sim = similarity(self.vector, c.vector, monthsElapsed);
    if (!sim) continue;
    if (!best || sim.sim > best.sim.sim || (sim.sim === best.sim.sim && c.wrapId < best.wrapId)) best = { wrapId: c.wrapId, sim };
  }
  if (!best || best.sim.sim < TWIN_THRESHOLD) return null;
  const other = pool.find((c) => c.wrapId === best!.wrapId)!;
  return { wrapId: best.wrapId, sim: best.sim.sim, tier: tier(best.sim.sim)!, reasons: reasons(self.vector, other.vector, best.sim) };
}
