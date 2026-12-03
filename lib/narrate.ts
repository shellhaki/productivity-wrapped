import { MONTHS, WEEKDAYS, type Stats } from './metrics';
import type { Archetype } from './score';

export type Fact = { id: string; label: string; value: string };
export type Tone = 'kind' | 'roast';
export type Narrative = { text: string; by: 'llm' | 'template' };

const fmt = (n: number) => n.toLocaleString('en-US');

/** Every number is calculated here, in code. The model only ever sees ids and labels. */
export function factsFrom(st: Stats, arch: Archetype): Fact[] {
  const f: Fact[] = [
    { id: 'archetype', label: 'the person\'s archetype name, e.g. "Marathoner"', value: arch.name },
    { id: 'total', label: 'total count of public actions this year', value: fmt(st.total) },
    { id: 'active_days', label: 'number of active days', value: fmt(st.activeDays) },
  ];
  if (st.bestMonth) f.push({ id: 'best_month', label: 'name of the busiest month', value: MONTHS[st.bestMonth.month] });
  const wd = st.weekday.indexOf(Math.max(...st.weekday));
  if (st.total > 0) f.push({ id: 'top_weekday', label: 'name of the busiest weekday', value: WEEKDAYS[wd] });
  if (st.longestStreak && st.longestStreak.days >= 3) f.push({ id: 'streak', label: 'length in days of the longest streak', value: fmt(st.longestStreak.days) });
  if (st.github?.topRepo) f.push({ id: 'top_repo', label: 'name of the most active repository', value: st.github.topRepo.name });
  if (st.github?.languages[0]) f.push({ id: 'top_language', label: 'most used programming language', value: st.github.languages[0].name });
  if (st.posts) f.push({ id: 'posts', label: 'number of posts written', value: fmt(st.posts) });
  if (st.solves) f.push({ id: 'solves', label: 'number of problems solved', value: fmt(st.solves) });
  if (st.lateNightCount) f.push({ id: 'late_nights', label: 'number of things done between midnight and 5am', value: fmt(st.lateNightCount) });
  return f;
}

export function fill(text: string, facts: Fact[]): string {
  const map = new Map(facts.map((f) => [f.id, f.value]));
  return text.replace(/\{\{([a-z_]+)\}\}/g, (_, id: string) => map.get(id) ?? '');
}

/**
 * Accept model output only if it has no digits, uses only known ids, and at least one of them.
 * Returns the filled sentence, or null to fall back to the template.
 */
export function checkModelText(text: unknown, facts: Fact[]): string | null {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  if (!t || t.length > 300) return null;
  if (/\d/.test(t)) return null;
  if (/https?:|<|>/i.test(t)) return null;
  const ids = new Set(facts.map((f) => f.id));
  const used = [...t.matchAll(/\{\{([^}]*)\}\}/g)].map((m) => m[1]);
  if (!used.length || used.some((u) => !ids.has(u))) return null;
  // Stray braces mean a malformed placeholder.
  if (/[{}]/.test(t.replace(/\{\{[a-z_]+\}\}/g, ''))) return null;
  return fill(t, facts);
}

export function templateText(facts: Fact[], tone: Tone): string {
  const has = (id: string) => facts.some((f) => f.id === id);
  let t: string;
  if (tone === 'kind') {
    t = '{{archetype}} year: {{total}} public moves over {{active_days}} active days';
    if (has('best_month')) t += ', peaking in {{best_month}}';
    if (has('streak')) t += ', with a {{streak}}-day streak';
    t += '.';
  } else {
    t = has('best_month')
      ? '{{best_month}} did the heavy lifting while the other months mostly supervised'
      : '{{total}} public moves, carefully spread out so nobody noticed';
    if (has('top_weekday')) t += ', and {{top_weekday}} carried the week';
    if (has('late_nights')) t += '. {{late_nights}} after-midnight sessions say sleep was optional';
    t += '.';
  }
  return fill(t, facts);
}

export type ModelCall = (facts: { id: string; label: string }[], tone: Tone) => Promise<string | null>;

export async function narrate(facts: Fact[], tone: Tone, model?: ModelCall | null): Promise<Narrative> {
  if (model) {
    try {
      const raw = await model(facts.map(({ id, label }) => ({ id, label })), tone);
      const ok = checkModelText(raw, facts);
      if (ok) return { text: ok, by: 'llm' };
    } catch {
      // fall through to the template
    }
  }
  return { text: templateText(facts, tone), by: 'template' };
}
