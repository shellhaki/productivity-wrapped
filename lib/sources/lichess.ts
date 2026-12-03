import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJson, fetchText } from '../http';
import { urlsIn } from '../text';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';
import { chessHighlights, openingFamily, type ChessGame } from './chess';

const LABEL = 'Lichess';
const MAX_GAMES = 3000;

const userSchema = z.object({
  id: z.string(),
  username: z.string(),
  title: z.string().optional(),
  disabled: z.boolean().optional(),
  profile: z.object({ bio: z.string().optional(), links: z.string().optional(), realName: z.string().optional() }).optional(),
  perfs: z.record(z.string(), z.object({ games: z.number().optional(), rating: z.number().optional() }).passthrough()).optional(),
  count: z.object({ all: z.number() }).passthrough().optional(),
});
const player = z.object({ user: z.object({ id: z.string(), name: z.string() }).optional(), rating: z.number().optional() });
const gameSchema = z.object({
  id: z.string(),
  speed: z.string(),
  perf: z.string().optional(),
  variant: z.string().optional(),
  lastMoveAt: z.number(),
  status: z.string(),
  winner: z.enum(['white', 'black']).optional(),
  players: z.object({ white: player, black: player }),
  opening: z.object({ name: z.string() }).optional(),
});

async function getUser(handle: string) {
  const u = await fetchJson(`https://lichess.org/api/user/${encodeURIComponent(handle)}`, userSchema, { label: LABEL, allow404: true });
  return u && !u.disabled ? u : null;
}

export const lichess: SourceAdapter = {
  id: 'lichess',
  label: 'Lichess',
  world: 'games',
  noun: 'Lichess username',
  handlePattern: /^[a-z0-9_-]{2,30}$/,
  normalize: (h) => h.trim().replace(/^@/, '').toLowerCase(),
  profileUrl: (h) => `https://lichess.org/@/${h}`,

  async find(handle): Promise<Profile | null> {
    const u = await getUser(handle);
    if (!u) return null;
    const perfs = Object.entries(u.perfs ?? {})
      .filter(([k, p]) => ['bullet', 'blitz', 'rapid', 'classical'].includes(k) && (p.games ?? 0) > 0)
      .sort((a, b) => (b[1].games ?? 0) - (a[1].games ?? 0))
      .slice(0, 2)
      .map(([k, p]) => `${k[0].toUpperCase()}${k.slice(1)} ${p.rating}`);
    return {
      source: 'lichess', handle: u.id, displayName: [u.title, u.profile?.realName || u.username].filter(Boolean).join(' '), url: `https://lichess.org/@/${u.username}`,
      summary: [`${(u.count?.all ?? 0).toLocaleString('en-US')} games all-time`, ...perfs].join(' · '),
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const u = await getUser(handle);
    if (!u) throw new SourceError('not_found', `No Lichess player called ${handle}.`);
    const url = `https://lichess.org/api/games/user/${encodeURIComponent(u.id)}?since=${from.getTime()}&until=${to.getTime()}&max=${MAX_GAMES}&moves=false&opening=true&clocks=false&evals=false`;
    const body = await fetchText(url, { label: LABEL, timeoutMs: 25_000, init: { headers: { accept: 'application/x-ndjson' } } });
    const games: ChessGame[] = [];
    let lines = 0;
    for (const line of (body ?? '').split('\n')) {
      if (!line.trim()) continue;
      lines++;
      let raw: unknown;
      try { raw = JSON.parse(line); } catch { continue; }
      const g = gameSchema.safeParse(raw);
      if (!g.success) continue;
      const color = g.data.players.white.user?.id === u.id ? 'white' : 'black';
      const mine = g.data.players[color];
      const opp = g.data.players[color === 'white' ? 'black' : 'white'];
      const result = g.data.winner ? (g.data.winner === color ? 'win' : 'loss') : ['draw', 'stalemate'].includes(g.data.status) ? 'draw' : 'loss';
      if (!g.data.winner && !['draw', 'stalemate'].includes(g.data.status)) continue; // aborted, unfinished
      games.push({
        at: new Date(g.data.lastMoveAt).toISOString(), url: `https://lichess.org/${g.data.id}`, result,
        speed: g.data.variant && g.data.variant !== 'standard' ? g.data.variant : g.data.speed,
        myRating: mine.rating, oppRating: opp.rating, oppName: opp.user?.name ?? 'Anonymous',
        opening: g.data.opening ? openingFamily(g.data.opening.name) : undefined,
      });
    }
    games.sort((a, b) => a.at.localeCompare(b.at));
    const acts: Activity[] = games.map((g) => ({ source: 'lichess', type: 'game', at: g.at, url: g.url, title: `vs ${g.oppName}`, count: 1, tags: [g.speed, g.result] }));
    const partial = lines >= MAX_GAMES;
    return {
      activities: acts,
      coverage: partial ? 'partial' : 'full',
      note: partial ? `Busy year: we read your latest ${MAX_GAMES.toLocaleString('en-US')} games.` : undefined,
      highlights: chessHighlights('lichess', games, `https://lichess.org/@/${u.username}`),
    };
  },
};

export async function lichessProof(handle: string): Promise<{ bio: string; links: string[] } | null> {
  const u = await getUser(handle);
  if (!u) return null;
  return { bio: u.profile?.bio ?? '', links: [...urlsIn(u.profile?.links ?? ''), ...urlsIn(u.profile?.bio ?? '')] };
}
