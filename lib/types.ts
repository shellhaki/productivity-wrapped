export const SOURCE_IDS = [
  'github', 'dev', 'medium', 'npm', 'hn', 'codeforces', 'leetcode',
  'bluesky', 'mastodon', 'chesscom', 'lichess', 'letterboxd', 'anilist', 'wikipedia', 'lastfm', 'youtube',
] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export type ActivityType =
  | 'contribution' | 'repo' | 'pr' | 'review' | 'issue' | 'release' | 'post' | 'comment' | 'solve'
  | 'game' | 'watch' | 'read' | 'listen' | 'edit' | 'video';

/** What part of life online a source belongs to. Drives slide colours and the "worlds" slide. */
export type World = 'code' | 'writing' | 'social' | 'games' | 'film' | 'anime' | 'music' | 'knowledge' | 'video' | 'puzzles';

/** One picture-able item in a list highlight (a film, an artist, a post). */
export type HighlightItem = { name: string; sub?: string; value?: number; url?: string; image?: string };

/**
 * A source-specific moment worth a slide of its own: a top artist, a rating climb, a most-liked post.
 * Every number is computed by the adapter from public data; `url` points at the evidence.
 */
export type Highlight = { id: string; source: SourceId; eyebrow: string; weight: number } & (
  | { kind: 'stat'; value: number; unit: string; sub?: string; url?: string; decimals?: number }
  | { kind: 'delta'; from: number; to: number; unit: string; sub?: string; url?: string }
  | { kind: 'list'; title: string; items: HighlightItem[] }
  | { kind: 'spotlight'; title: string; sub?: string; url?: string; image?: string; quote?: string }
);

/**
 * One piece of public activity.
 * `at` is either an ISO timestamp, or a bare local date `YYYY-MM-DD` when the source only gives days
 * (the GitHub calendar). Items tagged `detail` explain activity that is already counted elsewhere
 * (a PR is already inside the GitHub calendar), so they never add to daily totals.
 */
export type Activity = {
  source: string;
  type: ActivityType;
  at: string;
  title?: string;
  url?: string;
  count: number;
  metrics?: Record<string, number>;
  tags?: string[];
};

export type Profile = {
  source: SourceId;
  handle: string;
  displayName?: string;
  avatarUrl?: string;
  url: string;
  /** One plain line, e.g. "42 public repos". Never contact details. */
  summary: string;
};

export type FetchResult = {
  activities: Activity[];
  coverage: 'full' | 'partial';
  note?: string;
  /** Source-wide figures that are not tied to one day (stars, downloads, rating). */
  totals?: Record<string, number>;
  /** GitHub only: languages used the year before, to prove a language is new. */
  prevLanguages?: string[];
  /** Source-specific slides, already computed. */
  highlights?: Highlight[];
};

export interface SourceAdapter {
  id: SourceId;
  label: string;
  world: World;
  /** Kind of thing the handle names on that site, for messages. */
  noun: string;
  handlePattern: RegExp;
  normalize(handle: string): string;
  profileUrl(handle: string): string;
  find(handle: string): Promise<Profile | null>;
  fetchYear(handle: string, from: Date, to: Date): Promise<FetchResult>;
}

export type SourceStatus = 'pending' | 'ok' | 'not_found' | 'rate_limited' | 'unavailable' | 'disabled';

export type SourceRecord = {
  status: SourceStatus;
  message?: string;
  result?: FetchResult;
  fetchedAt?: string;
};
