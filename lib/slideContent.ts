import { MONTHS, WEEKDAYS } from './metrics';
import { fmtDelta } from './yoy';
import type { Slide } from './story';

const fmt = (n: number) => n.toLocaleString('en-US');
const trunc = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export type SlideCard = { title: string; big: string; lines: string[] };

/** Pure text mapping from a story slide to its share-card content. No links: images can't carry them. */
export function slideContent(s: Slide, name = 'you'): SlideCard {
  switch (s.kind) {
    case 'intro':
      return { title: 'PRODUCTIVITY WRAPPED 2026', big: trunc(s.name, 18), lines: ['Your year in public', `from ${s.sources.join(', ')}`] };
    case 'guess':
      return { title: 'QUICK GUESS', big: MONTHS[s.answer], lines: ['Which month was your busiest?'] };
    case 'total':
      return {
        title: 'TOTAL PUBLIC ACTIVITY', big: fmt(s.total),
        lines: [`${fmt(s.activeDays)} active days`, ...s.bySource.slice(0, 3).map((b) => `${b.label} ${fmt(b.count)}`), ...(s.restricted > 0 ? [`Plus ${fmt(s.restricted)} in private repos (count only)`] : [])],
      };
    case 'heatmap': {
      const active = Object.values(s.daily).filter((v) => v > 0).length;
      return { title: 'EVERY DAY OF YOUR YEAR', big: `${fmt(active)} days`, lines: ['Each block is a day'] };
    }
    case 'bestMonth':
      return { title: 'YOUR BEST MONTH', big: MONTHS[s.month], lines: [`${fmt(s.count)} moves`, `${Math.round(s.share * 100)}% of the year`] };
    case 'yoy':
      return {
        title: 'VERSUS LAST YEAR', big: fmtDelta(s.yoy.dTotal),
        lines: [`${fmtDelta(s.yoy.dActiveDays)} active days`, s.yoy.dScore === null ? 'no score to compare' : `${fmtDelta(s.yoy.dScore)} points`],
      };
    case 'weekday': {
      const top = s.weekday.indexOf(Math.max(...s.weekday));
      return { title: 'WEEKLY RHYTHM', big: WEEKDAYS[top], lines: [`${WEEKDAYS[top]} leads the week`] };
    }
    case 'lateNight':
      return {
        title: 'LATE-NIGHT MOMENT', big: s.time,
        lines: [new Date(`${s.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }), ...(s.count > 1 ? [`${fmt(s.count)} things after midnight`] : [])],
      };
    case 'topProject':
      return { title: 'TOP PROJECT', big: trunc(s.repo.name, 20), lines: [`${fmt(s.repo.value)} commits this year`] };
    case 'reposplit':
      return { title: 'WHERE YOUR CODE WENT', big: trunc(s.repos[0]?.name ?? '—', 20), lines: s.repos.slice(0, 5).map((r) => `${r.name} ${fmt(r.value)}`) };
    case 'languages':
      return { title: 'LANGUAGES', big: trunc(s.languages[0]?.name ?? '—', 16), lines: s.languages.slice(0, 5).map((l) => `${l.name} ${Math.round(l.share * 100)}%`) };
    case 'graveyard':
      return { title: 'QUIET REPO GRAVEYARD', big: `${s.repos.length} repos`, lines: s.repos.slice(0, 5).map((r) => `${r.name} · quiet ${r.value}d`) };
    case 'writing': {
      const lines = [`${fmt(s.solves)} solved`, `${fmt(s.comments)} comments`];
      if (s.topPost) lines.unshift(`Top: ${trunc(s.topPost.title, 60)}`);
      return { title: 'WRITING AND SOLVING', big: `${fmt(s.posts)} posts`, lines };
    }
    case 'achievements':
      return { title: 'WHAT YOU ACHIEVED', big: `${s.items.length} wins`, lines: s.items.slice(0, 5).map((a) => trunc(a.title, 60)) };
    case 'archetype':
      return { title: 'YOUR ARCHETYPE', big: trunc(s.archetype.name, 20), lines: [trunc(`Because ${s.archetype.why}`, 100)] };
    case 'score':
      return s.score.kind === 'score'
        ? { title: 'PUBLIC OUTPUT SCORE', big: `${s.score.score} ${s.score.grade}`, lines: [trunc(s.score.gradeText, 100)] }
        : { title: 'PUBLIC OUTPUT SCORE', big: '—', lines: ['Not enough public data', `${s.score.activeDays} of 10 active days needed`] };
    case 'sentence':
      return { title: 'YOUR YEAR IN ONE SENTENCE', big: trunc(s.kind_.text, 80), lines: [] };
    case 'twin':
      return { title: 'PRODUCTIVITY TWIN', big: 'Twin?', lines: ['Opt-in pool only', 'Needs 20+ active days'] };
    case 'share':
      return { title: "THAT'S A WRAP", big: trunc(name, 18), lines: ['See the maths and share the story'] };
    case 'appCard':
      return { title: 'YOUR CARD', big: trunc(s.handle, 18), lines: [s.empty ? 'No public activity in 2026 yet' : 'Single-app wrap 2026'] };
  }
}
