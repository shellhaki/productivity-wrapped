import type { SourceAdapter, SourceId, World } from '../types';
import { anilist } from './anilist';
import { bluesky } from './bluesky';
import { chesscom } from './chesscom';
import { codeforces } from './codeforces';
import { dev } from './dev';
import { github } from './github';
import { hn } from './hn';
import { lastfm, lastfmEnabled } from './lastfm';
import { letterboxd } from './letterboxd';
import { leetcode, leetcodeEnabled } from './leetcode';
import { lichess } from './lichess';
import { mastodon } from './mastodon';
import { medium } from './medium';
import { npm } from './npm';
import { wikipedia } from './wikipedia';
import { youtube, youtubeEnabled } from './youtube';

/** Order here is the order sources are shown in: broadest first. */
export const ADAPTERS: Record<SourceId, SourceAdapter> = {
  bluesky, mastodon, lastfm, letterboxd, youtube, chesscom, lichess, anilist, wikipedia,
  github, dev, medium, hn, npm, codeforces, leetcode,
};

export function worldOf(id: SourceId): World {
  return ADAPTERS[id].world;
}

export function isSourceId(x: unknown): x is SourceId {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(ADAPTERS, x);
}

export function sourceEnabled(id: SourceId): boolean {
  if (id === 'leetcode') return leetcodeEnabled();
  if (id === 'lastfm') return lastfmEnabled();
  if (id === 'youtube') return youtubeEnabled();
  return true;
}

export function enabledSources(): SourceId[] {
  return (Object.keys(ADAPTERS) as SourceId[]).filter(sourceEnabled);
}

/** Normalised handle, or null when it cannot be a handle on that site. */
export function cleanHandle(id: SourceId, raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const h = ADAPTERS[id].normalize(raw);
  return ADAPTERS[id].handlePattern.test(h) ? h : null;
}

/** Sources whose profile bio can hold a claim code. */
export const CLAIM_SOURCES = ['github', 'bluesky', 'mastodon', 'lichess', 'dev'] as const;
export type ClaimSource = (typeof CLAIM_SOURCES)[number];
export function isClaimSource(x: unknown): x is ClaimSource {
  return (CLAIM_SOURCES as readonly unknown[]).includes(x);
}

/** Does any of these URLs point at this source profile? Used for "linked from a claimed profile". */
export function linksTo(id: SourceId, handle: string, links: string[]): boolean {
  const h = handle.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns: Record<SourceId, RegExp[]> = {
    github: [new RegExp(`^https?://(www\\.)?github\\.com/${h}/?$`, 'i')],
    dev: [new RegExp(`^https?://(www\\.)?dev\\.to/${h}/?$`, 'i')],
    medium: [new RegExp(`^https?://(www\\.)?medium\\.com/@${h}/?$`, 'i'), new RegExp(`^https?://${h}\\.medium\\.com/?$`, 'i')],
    npm: [new RegExp(`^https?://(www\\.)?npmjs\\.com/~${h}/?$`, 'i')],
    hn: [new RegExp(`^https?://news\\.ycombinator\\.com/user\\?id=${h}$`, 'i')],
    codeforces: [new RegExp(`^https?://(www\\.)?codeforces\\.com/profile/${h}/?$`, 'i')],
    leetcode: [new RegExp(`^https?://(www\\.)?leetcode\\.com/(u/)?${h}/?$`, 'i')],
    bluesky: [new RegExp(`^https?://bsky\\.app/profile/${h}/?$`, 'i')],
    mastodon: (() => {
      const [u, inst] = handle.toLowerCase().split('@');
      const e = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return [new RegExp(`^https?://${e(inst ?? '')}/@${e(u)}/?$`, 'i')];
    })(),
    chesscom: [new RegExp(`^https?://(www\\.)?chess\\.com/member/${h}/?$`, 'i')],
    lichess: [new RegExp(`^https?://(www\\.)?lichess\\.org/@/${h}/?$`, 'i')],
    letterboxd: [new RegExp(`^https?://(www\\.)?letterboxd\\.com/${h}/?$`, 'i')],
    anilist: [new RegExp(`^https?://(www\\.)?anilist\\.co/user/${h}/?$`, 'i')],
    wikipedia: [new RegExp(`^https?://en\\.wikipedia\\.org/wiki/User:${h.replace(/ /g, '[ _]')}/?$`, 'i')],
    lastfm: [new RegExp(`^https?://(www\\.)?last\\.fm/user/${h}/?$`, 'i')],
    youtube: [new RegExp(`^https?://(www\\.)?youtube\\.com/@${h}/?$`, 'i')],
  };
  return links.some((l) => patterns[id].some((p) => p.test(l.trim().replace(/[).,]+$/, ''))));
}
