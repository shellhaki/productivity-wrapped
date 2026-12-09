import { modelFromEnv } from './llm';
import { YEAR } from './range';
import { achievements, computeStats, localParts, type Achievement, type Stats } from './metrics';
import { factsFrom, narrate, type Narrative } from './narrate';
import { archetype, computeScore, type Archetype, type Score } from './score';
import { buildAppStory, buildStory, type Slide } from './story';
import type { FetchResult, SourceId } from './types';
import type { ModelCall } from './narrate';
import { yoyDeltas, type YoY } from './yoy';

export const RESULT_VERSION = 2;

export type WrapResult = {
  version: number;
  name: string;
  stats: Stats;
  achievements: Achievement[];
  archetype: Archetype;
  score: Score;
  narrative: { kind: Narrative; roast: Narrative };
  slides: Slide[];
  githubLogin?: string;
  yoy: YoY | null;
};

/** The year in the user's local dates: 1 January to today (or 31 December). */
export function localRange(tz: string, to: Date) {
  const fromDate = `${YEAR}-01-01`;
  const today = localParts(to.toISOString(), tz).date;
  const end = `${YEAR}-12-31`;
  return { fromDate, toDate: today > end ? end : today < fromDate ? fromDate : today };
}

export async function buildResult(opts: {
  name: string;
  tz: string;
  results: Partial<Record<SourceId, FetchResult>>;
  to: Date;
  handles: Partial<Record<SourceId, string>>;
  twin: boolean;
  model?: ModelCall | null;
  prevResults?: Partial<Record<SourceId, FetchResult>>;
}): Promise<WrapResult> {
  const { fromDate, toDate } = localRange(opts.tz, opts.to);
  const stats = computeStats(opts.results, opts.tz, fromDate, toDate);
  const yoy = opts.prevResults
    ? yoyDeltas(stats, computeStats(opts.prevResults, opts.tz, `${YEAR - 1}-01-01`, `${YEAR - 1}-12-31`))
    : null;
  const ach = achievements(stats, opts.handles.github);
  const arch = archetype(stats);
  const score = computeScore(stats);
  const facts = factsFrom(stats, arch);
  const model = opts.model === undefined ? modelFromEnv() : opts.model;
  const [kind, roast] = await Promise.all([narrate(facts, 'kind', model), narrate(facts, 'roast', model)]);
  const narrative = { kind, roast };
  const slides = buildStory({ name: opts.name, stats, achievements: ach, archetype: arch, score, narrative, twin: opts.twin, yoy });
  return { version: RESULT_VERSION, name: opts.name, stats, achievements: ach, archetype: arch, score, narrative, slides, githubLogin: opts.handles.github, yoy };
}

export function buildAppResult(source: SourceId, handle: string, result: FetchResult, tz: string, to: Date) {
  const { fromDate, toDate } = localRange(tz, to);
  const stats = computeStats({ [source]: result }, tz, fromDate, toDate);
  return { stats, slides: buildAppStory(source, handle, stats, source === 'github' ? handle : undefined) };
}
