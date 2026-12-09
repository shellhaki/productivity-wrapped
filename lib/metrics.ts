import { MONTHS, WEEKDAYS } from './months';
import { ADAPTERS } from './sources';
import type { Activity, ActivityType, FetchResult, Highlight, SourceId, World } from './types';

export { MONTHS, WEEKDAYS };

/** Date parts of an activity in the user's time zone. Bare dates are already local. */
export function localParts(at: string, tz: string): { date: string; hour: number | null; minute: number | null } {
  if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return { date: at, hour: null, minute: null };
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return { date: '', hour: null, minute: null };
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')), minute: Number(get('minute')) };
}

function dayIndex(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}
/** 0 = Monday … 6 = Sunday */
export function weekday(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

const countable = (a: Activity) => !a.tags?.includes('detail') && a.count > 0;
const hasTag = (a: Activity, t: string) => !!a.tags?.includes(t);

export type Evidence = { text: string; url?: string };
export type LangShare = { name: string; share: number; isNew: boolean };
export type RepoRef = { name: string; url?: string; value: number };

export type Stats = {
  tz: string;
  from: string; // local date
  to: string; // local date
  sources: SourceId[];
  daily: Record<string, number>;
  total: number;
  bySource: Partial<Record<SourceId, number>>;
  activeDays: number;
  daysElapsed: number;
  biggestDay: { date: string; count: number } | null;
  longestStreak: { days: number; start: string; end: string } | null;
  monthly: number[];
  monthsElapsed: number;
  bestMonth: { month: number; count: number; share: number } | null;
  weekday: number[];
  weeksElapsed: number;
  activeWeeks: number;
  lateNight: { date: string; time: string; url?: string; source: string } | null;
  lateNightCount: number;
  github: null | {
    contributions: number; commits: number; prs: number; prsMerged: number; reviews: number; issues: number; restricted: number; stars: number;
    topRepo: RepoRef | null; reposCreated: RepoRef[]; quietRepos: RepoRef[]; topNewRepo: RepoRef | null;
    repoSplit: { name: string; url?: string; commits: number; own: boolean }[];
    firstExternal: { title: string; url: string; date: string } | null;
    languages: LangShare[]; newLanguagesProven: boolean; releases: number;
  };
  npm: null | { releases: number; downloads: number; topPackage: RepoRef | null };
  posts: number;
  topPost: { title: string; url?: string; source: string; score: number } | null;
  comments: number;
  solves: number;
  /** Countable totals per activity type (a game, an edit, an episode…). */
  byType: Partial<Record<ActivityType, number>>;
  /** Parts of life online with any activity, biggest first. */
  worlds: { world: World; count: number; sources: SourceId[] }[];
  /** Source-specific slides from every ticked source, best first. */
  highlights: Highlight[];
  games: number;
  films: number;
  episodes: number;
  edits: number;
  videos: number;
  scrobbles: number;
  likes: number;
  /** Counts used by the twin's activity mix. See MIX_NAMES in twin.ts. */
  mix: number[];
  coverage: Partial<Record<SourceId, { coverage: 'full' | 'partial'; note?: string }>>;
};


/**
 * All year figures, from the activities of the sources the user ticked.
 * `fromDate` and `toDate` are the user's local dates (inclusive).
 */
export function computeStats(results: Partial<Record<SourceId, FetchResult>>, tz: string, fromDate: string, toDate: string): Stats {
  const sources = Object.keys(results) as SourceId[];
  const all: (Activity & { local: ReturnType<typeof localParts> })[] = [];
  for (const id of sources) {
    for (const a of results[id]?.activities ?? []) {
      const local = localParts(a.at, tz);
      if (!local.date || local.date < fromDate || local.date > toDate) continue;
      all.push({ ...a, local });
    }
  }

  const daily: Record<string, number> = {};
  const bySource: Partial<Record<SourceId, number>> = {};
  for (const a of all) {
    if (!countable(a)) continue;
    daily[a.local.date] = (daily[a.local.date] ?? 0) + a.count;
    bySource[a.source as SourceId] = (bySource[a.source as SourceId] ?? 0) + a.count;
  }
  const days = Object.keys(daily).sort();
  const total = days.reduce((s, d) => s + daily[d], 0);

  let biggestDay: Stats['biggestDay'] = null;
  for (const d of days) if (!biggestDay || daily[d] > biggestDay.count) biggestDay = { date: d, count: daily[d] };

  let longestStreak: Stats['longestStreak'] = null;
  let runStart = '';
  let prev = Number.NaN;
  for (const d of days) {
    const i = dayIndex(d);
    if (i !== prev + 1) runStart = d;
    const len = i - dayIndex(runStart) + 1;
    if (!longestStreak || len > longestStreak.days) longestStreak = { days: len, start: runStart, end: d };
    prev = i;
  }

  const monthly = new Array(12).fill(0);
  const weekdays = new Array(7).fill(0);
  const startIdx = dayIndex(fromDate);
  const activeWeekSet = new Set<number>();
  for (const d of days) {
    monthly[Number(d.slice(5, 7)) - 1] += daily[d];
    weekdays[weekday(d)] += daily[d];
    activeWeekSet.add(Math.floor((dayIndex(d) - startIdx) / 7));
  }
  const daysElapsed = dayIndex(toDate) - startIdx + 1;
  const weeksElapsed = Math.ceil(daysElapsed / 7);
  const monthsElapsed = Number(toDate.slice(5, 7)) - Number(fromDate.slice(5, 7)) + 1;
  let bestMonth: Stats['bestMonth'] = null;
  monthly.forEach((c, m) => {
    if (c > 0 && (!bestMonth || c > bestMonth.count)) bestMonth = { month: m, count: c, share: total ? c / total : 0 };
  });

  // Late night: midnight to 5am local, from items that carry a real time.
  let lateNight: Stats['lateNight'] = null;
  let lateNightCount = 0;
  let lateScore = -1;
  for (const a of all) {
    const { hour, minute } = a.local;
    if (hour === null || minute === null || hour >= 5) continue;
    lateNightCount++;
    const score = hour * 60 + minute;
    if (score > lateScore) {
      lateScore = score;
      lateNight = { date: a.local.date, time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, url: a.url, source: a.source };
    }
  }

  const gh = results.github;
  let github: Stats['github'] = null;
  if (gh) {
    const t = gh.totals ?? {};
    const ghActs = all.filter((a) => a.source === 'github');
    const commitRepos = ghActs.filter((a) => a.type === 'repo' && hasTag(a, 'commits'));
    const top = [...commitRepos].sort((a, b) => (b.metrics?.commits ?? 0) - (a.metrics?.commits ?? 0) || (a.title ?? '').localeCompare(b.title ?? ''))[0];
    const created = ghActs.filter((a) => a.type === 'repo' && hasTag(a, 'created'));
    const topNew = [...created].sort((a, b) => (b.metrics?.stars ?? 0) - (a.metrics?.stars ?? 0) || (a.title ?? '').localeCompare(b.title ?? ''))[0];
    const prs = ghActs.filter((a) => a.type === 'pr');
    const external = [...prs, ...ghActs.filter((a) => a.type === 'issue')].filter((a) => hasTag(a, 'external')).sort((a, b) => a.at.localeCompare(b.at))[0];

    // Language shares: commits per repo language, plus one per new repo.
    const langWeight = new Map<string, number>();
    for (const a of [...commitRepos, ...created]) {
      const l = a.tags?.find((x) => x.startsWith('lang:'))?.slice(5);
      if (!l) continue;
      langWeight.set(l, (langWeight.get(l) ?? 0) + (a.metrics?.commits ?? 1));
    }
    const langTotal = [...langWeight.values()].reduce((s, n) => s + n, 0);
    const prevLangs = gh.prevLanguages ? new Set(gh.prevLanguages) : null;
    const languages = [...langWeight.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, w]) => ({ name, share: langTotal ? w / langTotal : 0, isNew: prevLangs ? !prevLangs.has(name) : false }));

    const ref = (a: Activity | undefined, metric: string): RepoRef | null => (a ? { name: a.title ?? '', url: a.url, value: a.metrics?.[metric] ?? 0 } : null);
    github = {
      contributions: t.contributions ?? 0,
      commits: t.commits ?? 0,
      prs: t.prs ?? 0,
      prsMerged: prs.filter((a) => hasTag(a, 'merged')).length,
      reviews: t.reviews ?? 0,
      issues: t.issues ?? 0,
      restricted: t.restricted ?? 0,
      stars: t.stars ?? 0,
      topRepo: top && (top.metrics?.commits ?? 0) > 0 ? ref(top, 'commits') : null,
      reposCreated: created.map((a) => ref(a, 'stars')!),
      quietRepos: created.filter((a) => hasTag(a, 'quiet')).map((a) => ref(a, 'quietDays')!),
      topNewRepo: topNew && (topNew.metrics?.stars ?? 0) > 0 ? ref(topNew, 'stars') : null,
      firstExternal: external ? { title: external.title ?? '', url: external.url ?? '', date: external.local.date } : null,
      languages,
      newLanguagesProven: !!prevLangs,
      releases: ghActs.filter((a) => a.type === 'release').length,
      repoSplit: commitRepos
        .map((a) => ({ name: a.title ?? '', url: a.url, commits: a.metrics?.commits ?? 0, own: hasTag(a, 'own') }))
        .filter((r) => r.name && r.commits > 0)
        .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
        .slice(0, 6),
    };
  }

  let npm: Stats['npm'] = null;
  if (results.npm) {
    const pk = all.filter((a) => a.source === 'npm');
    const top = pk.filter((a) => hasTag(a, 'package')).sort((a, b) => (b.metrics?.downloads ?? 0) - (a.metrics?.downloads ?? 0))[0];
    npm = {
      releases: pk.filter((a) => a.type === 'release').length,
      downloads: results.npm.totals?.downloads ?? 0,
      topPackage: top && (top.metrics?.downloads ?? 0) > 0 ? { name: top.title ?? '', url: top.url, value: top.metrics?.downloads ?? 0 } : null,
    };
  }

  const posts = all.filter((a) => a.type === 'post');
  const postScore = (a: Activity) => (a.metrics?.reactions ?? 0) + (a.metrics?.points ?? 0) + (a.metrics?.comments ?? 0) + (a.metrics?.likes ?? 0);
  const best = [...posts].sort((a, b) => postScore(b) - postScore(a) || a.at.localeCompare(b.at))[0];
  const solves = all.filter((a) => a.type === 'solve').length;

  const byType: Stats['byType'] = {};
  for (const a of all) if (countable(a)) byType[a.type] = (byType[a.type] ?? 0) + a.count;
  const worldMap = new Map<World, { count: number; sources: SourceId[] }>();
  for (const id of sources) {
    const n = bySource[id] ?? (results[id]?.highlights?.length ? 1 : 0);
    if (!n) continue;
    const w = ADAPTERS[id].world;
    const cur = worldMap.get(w) ?? { count: 0, sources: [] };
    cur.count += bySource[id] ?? 0;
    cur.sources.push(id);
    worldMap.set(w, cur);
  }
  const worlds = [...worldMap.entries()].map(([world, v]) => ({ world, ...v })).sort((a, b) => b.count - a.count || a.world.localeCompare(b.world));
  const highlights = sources.flatMap((id) => results[id]?.highlights ?? []).sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  const sumType = (t: ActivityType, src?: SourceId) => all.filter((a) => a.type === t && (!src || a.source === src) && countable(a)).reduce((n, a) => n + a.count, 0);

  const coverage: Stats['coverage'] = {};
  for (const id of sources) coverage[id] = { coverage: results[id]!.coverage, note: results[id]!.note };

  return {
    tz, from: fromDate, to: toDate, sources, daily, total, bySource,
    activeDays: days.length, daysElapsed, biggestDay, longestStreak,
    monthly, monthsElapsed, bestMonth, weekday: weekdays, weeksElapsed, activeWeeks: activeWeekSet.size,
    lateNight, lateNightCount, github, npm,
    posts: posts.length,
    topPost: best ? { title: best.title ?? 'Untitled', url: best.url, source: best.source, score: postScore(best) } : null,
    comments: all.filter((a) => a.type === 'comment').length,
    solves,
    byType, worlds, highlights,
    games: sumType('game'),
    films: sumType('watch', 'letterboxd'),
    episodes: sumType('watch', 'anilist'),
    edits: sumType('edit'),
    videos: sumType('video'),
    scrobbles: results.lastfm?.totals?.scrobbles ?? 0,
    likes: all.reduce((n, a) => n + (a.metrics?.likes ?? 0), 0),
    mix: [github?.commits ?? 0, github?.prs ?? 0, github?.reviews ?? 0, github?.issues ?? 0, posts.length, solves, sumType('game'), sumType('watch') + sumType('read'), sumType('edit'), sumType('video')],
    coverage,
  };
}

export type Achievement = { id: string; title: string; detail: string; evidence: Evidence[] };

const fmt = (n: number) => n.toLocaleString('en-US');
function longDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** Only what was earned, each with links to the evidence. */
export function achievements(s: Stats, githubLogin?: string): Achievement[] {
  const out: Achievement[] = [];
  const ghDay = (d: string) => (githubLogin && s.github ? `https://github.com/${githubLogin}?tab=overview&from=${d}&to=${d}` : undefined);
  if (s.biggestDay && s.biggestDay.count >= 2) {
    out.push({ id: 'biggest_day', title: 'Biggest day', detail: `${fmt(s.biggestDay.count)} things on ${longDate(s.biggestDay.date)}`, evidence: [{ text: longDate(s.biggestDay.date), url: ghDay(s.biggestDay.date) }] });
  }
  if (s.longestStreak && s.longestStreak.days >= 3) {
    out.push({ id: 'streak', title: 'Longest streak', detail: `${s.longestStreak.days} days in a row, ${longDate(s.longestStreak.start)} to ${longDate(s.longestStreak.end)}`, evidence: [{ text: `${s.longestStreak.start} to ${s.longestStreak.end}` }] });
  }
  if (s.bestMonth) out.push({ id: 'best_month', title: 'Best month', detail: `${MONTHS[s.bestMonth.month]}, with ${fmt(s.bestMonth.count)}`, evidence: [{ text: `${Math.round(s.bestMonth.share * 100)}% of the year` }] });
  const g = s.github;
  if (g?.topRepo) out.push({ id: 'top_repo', title: 'Most active repo', detail: `${g.topRepo.name}: ${fmt(g.topRepo.value)} commits`, evidence: [{ text: g.topRepo.name, url: g.topRepo.url }] });
  if (g && g.reposCreated.length) out.push({ id: 'repos_started', title: 'Repos started', detail: `${g.reposCreated.length} new public repos`, evidence: g.reposCreated.slice(0, 10).map((r) => ({ text: r.name, url: r.url })) });
  if (g && g.prsMerged) out.push({ id: 'prs_merged', title: 'PRs merged', detail: `${fmt(g.prsMerged)} pull requests merged`, evidence: [{ text: 'Your pull requests', url: githubLogin ? `https://github.com/pulls?q=is%3Apr+author%3A${githubLogin}+is%3Amerged+created%3A${s.from}..${s.to}` : undefined }] });
  if (g?.firstExternal) out.push({ id: 'first_external', title: "First contribution to someone else's repo this year", detail: `${g.firstExternal.title} (${longDate(g.firstExternal.date)})`, evidence: [{ text: g.firstExternal.title, url: g.firstExternal.url }] });
  if (g?.topNewRepo) out.push({ id: 'top_new_repo', title: 'Top starred new repo', detail: `${g.topNewRepo.name}: ${fmt(g.topNewRepo.value)} stars`, evidence: [{ text: g.topNewRepo.name, url: g.topNewRepo.url }] });
  if (g && g.languages.length) {
    const fresh = g.languages.filter((l) => l.isNew).map((l) => l.name);
    out.push({
      id: 'languages', title: 'Languages used',
      detail: `${g.languages.length} languages${g.newLanguagesProven && fresh.length ? `; new since last year: ${fresh.join(', ')}` : ''}`,
      evidence: g.languages.slice(0, 8).map((l) => ({ text: `${l.name} ${Math.round(l.share * 100)}%` })),
    });
  }
  const releases = (g?.releases ?? 0) + (s.npm?.releases ?? 0);
  if (releases) out.push({ id: 'releases', title: 'Releases shipped', detail: `${fmt(releases)} releases${s.npm?.downloads ? `, ${fmt(s.npm.downloads)} npm downloads` : ''}`, evidence: s.npm?.topPackage ? [{ text: s.npm.topPackage.name, url: s.npm.topPackage.url }] : [] });
  if (s.posts) out.push({ id: 'posts', title: 'Posts published', detail: `${fmt(s.posts)} posts${s.topPost ? `; top: "${s.topPost.title}"` : ''}`, evidence: s.topPost ? [{ text: s.topPost.title, url: s.topPost.url }] : [] });
  if (s.solves) out.push({ id: 'solves', title: 'Problems solved', detail: `${fmt(s.solves)} problems solved`, evidence: [] });
  return out;
}
