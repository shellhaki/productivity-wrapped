import { MONTHS } from './metrics';
import type { WrapResult } from './build';

/** Markdown draft of a wrap for publishing elsewhere. Pure: pass the public origin and wrap id for embeds. */
export function devMarkdown(r: WrapResult, origin: string, id: string): { title: string; body: string } {
  const st = r.stats;
  const score = r.score.kind === 'score' ? `${r.score.score} ${r.score.grade} — ${r.score.gradeText}` : 'Not enough public data for a score (needs 10 active days).';
  const ach = r.achievements.map((a) => {
    const ev = a.evidence.map((e) => (e.url ? `[${e.text}](${e.url})` : e.text)).join(', ');
    return `- **${a.title}** ${a.detail}${ev ? ` _(proof: ${ev})_` : ''}`;
  });
  const parts = r.score.kind === 'score'
    ? r.score.parts.map((p) => `| ${p.name} | ${p.inputs} | \`${p.formula}\` | ${p.value.toFixed(3)} | ${(p.points * p.value).toFixed(1)} |`).join('\n')
    : '';
  const langs = st.github?.languages.slice(0, 6).map((l) => `- ${l.name} (${Math.round(l.share * 100)}%)`).join('\n') ?? '';
  const body = [
    `${r.narrative.kind.text}`,
    '',
    `This is my Productivity Wrapped 2026 — ${st.total.toLocaleString('en-US')} public moves over ${st.activeDays} active days,${st.bestMonth ? ` busiest in ${MONTHS[st.bestMonth.month]},` : ''} all from public data. [See the full story](${origin}/w/${id}/summary)`,
    '',
    '## What I achieved',
    '',
    ...(ach.length ? ach : ['_Quiet year in public — still counts._']),
    '',
    '## Public output score',
    '',
    score,
    '',
    ...(r.score.kind === 'score' ? ['| Part | Inputs | Formula | Value | Points |', '|---|---|---|---|---|', parts, '', 'Private and offline work is invisible here, and activity is not the same as value.'] : []),
    '',
    ...(langs ? ['## Languages', '', langs, ''] : []),
    `![Wrapped 2026](${origin}/api/badge/${id}/card)`,
    '',
    '_Generated from public data only. Nothing was combined until I ticked it._',
  ].join('\n');
  return { title: `My 2026 Productivity Wrapped: ${st.total.toLocaleString('en-US')} public moves`, body };
}
