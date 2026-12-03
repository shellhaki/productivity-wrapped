import type { SourceAdapter, SourceId } from '../types';
import { codeforces } from './codeforces';
import { dev } from './dev';
import { github } from './github';
import { hn } from './hn';
import { leetcode, leetcodeEnabled } from './leetcode';
import { medium } from './medium';
import { npm } from './npm';

export const ADAPTERS: Record<SourceId, SourceAdapter> = { github, dev, medium, npm, hn, codeforces, leetcode };

export function isSourceId(x: unknown): x is SourceId {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(ADAPTERS, x);
}

export function sourceEnabled(id: SourceId): boolean {
  return id !== 'leetcode' || leetcodeEnabled();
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
export const CLAIM_SOURCES = ['github', 'dev'] as const;
export type ClaimSource = (typeof CLAIM_SOURCES)[number];
export function isClaimSource(x: unknown): x is ClaimSource {
  return x === 'github' || x === 'dev';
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
  };
  return links.some((l) => patterns[id].some((p) => p.test(l.trim().replace(/[).,]+$/, ''))));
}
