export const SOURCE_IDS = ['github', 'dev', 'medium', 'npm', 'hn', 'codeforces', 'leetcode'] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export type ActivityType =
  | 'contribution' | 'repo' | 'pr' | 'review' | 'issue' | 'release' | 'post' | 'comment' | 'solve';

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
};

export interface SourceAdapter {
  id: SourceId;
  label: string;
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
