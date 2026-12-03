import { randomBytes } from 'node:crypto';
import { sql } from './db';
import { devProof } from './sources/dev';
import { githubProof } from './sources/github';
import { linksTo, type ClaimSource } from './sources';
import type { SourceId } from './types';
import type { Handles } from './wraps';

export function newCode(): string {
  // 10 lowercase letters and digits, easy to paste into a bio.
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return `pw-${[...randomBytes(10)].map((b) => alphabet[b % alphabet.length]).join('')}`;
}

export async function proofFor(source: ClaimSource, handle: string) {
  return source === 'github' ? githubProof(handle) : devProof(handle);
}

export async function verifiedClaims(wrapId: string): Promise<{ source: ClaimSource; handle: string }[]> {
  return sql<{ source: ClaimSource; handle: string }>(`select source, handle from claims where wrap_id = $1 and verified_at is not null order by source`, [wrapId]);
}

export type Eligibility = Partial<Record<SourceId, 'claimed' | 'linked' | 'unproven'>>;

/** Each source on a public profile must be claimed, or linked from a claimed profile. */
export async function eligibility(wrapId: string, handles: Handles): Promise<Eligibility> {
  const claims = await verifiedClaims(wrapId);
  const out: Eligibility = {};
  const links: string[] = [];
  for (const c of claims) {
    const p = await proofFor(c.source, c.handle).catch(() => null);
    if (p) links.push(...p.links);
  }
  for (const [source, handle] of Object.entries(handles) as [SourceId, string][]) {
    if (claims.some((c) => c.source === source && c.handle.toLowerCase() === handle.toLowerCase())) out[source] = 'claimed';
    else if (linksTo(source, handle, links)) out[source] = 'linked';
    else out[source] = 'unproven';
  }
  return out;
}
