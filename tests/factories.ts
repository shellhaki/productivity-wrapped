import type { Stats } from '@/lib/metrics';

/** A neutral Stats object; tests override what they care about. */
export function mkStats(o: Partial<Stats> = {}): Stats {
  return {
    tz: 'UTC', from: '2026-01-01', to: '2026-12-03', sources: ['github'], daily: {}, total: 100, bySource: {}, activeDays: 50, daysElapsed: 337,
    biggestDay: null, longestStreak: null, monthly: new Array(12).fill(0), monthsElapsed: 12, bestMonth: null, weekday: new Array(7).fill(0),
    weeksElapsed: 49, activeWeeks: 20, lateNight: null, lateNightCount: 0, github: null, npm: null, posts: 0, topPost: null, comments: 0, solves: 0,
    byType: {}, worlds: [], highlights: [], games: 0, films: 0, episodes: 0, edits: 0, videos: 0, scrobbles: 0, likes: 0,
    mix: [0, 0, 0, 0, 0, 0], coverage: {},
    ...o,
  };
}

export function mkGithub(o: Partial<NonNullable<Stats['github']>> = {}): NonNullable<Stats['github']> {
  return {
    contributions: 0, commits: 0, prs: 0, prsMerged: 0, reviews: 0, issues: 0, restricted: 0, stars: 0, topRepo: null, reposCreated: [], quietRepos: [],
    repoSplit: [],
    topNewRepo: null, firstExternal: null, languages: [], newLanguagesProven: false, releases: 0,
    ...o,
  };
}
