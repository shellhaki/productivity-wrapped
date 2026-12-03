import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJson, mapLimit } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';
import { chessHighlights, openingFamily, type ChessGame } from './chess';

const LABEL = 'Chess.com';
const API = 'https://api.chess.com/pub/player';

const playerSchema = z.object({ username: z.string(), name: z.string().optional(), avatar: z.string().optional(), url: z.string(), title: z.string().optional(), followers: z.number().optional() });
const statsSchema = z.record(z.string(), z.unknown());
const archivesSchema = z.object({ archives: z.array(z.string()) });
const side = z.object({ username: z.string(), rating: z.number().optional(), result: z.string() });
const monthSchema = z.object({
  games: z.array(z.object({ url: z.string(), end_time: z.number(), time_class: z.string(), rules: z.string().optional(), eco: z.string().optional(), white: side, black: side })),
});

const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

/**
 * Chess.com names the opening in a URL like
 * https://www.chess.com/openings/Sicilian-Defense-Najdorf-Variation-6.Be3. Keep the family: "Sicilian Defense".
 */
export function openingFromEco(eco?: string): string | undefined {
  const slug = eco?.match(/\/openings\/([^/?#]+)/)?.[1];
  if (!slug) return undefined;
  const words = decodeURIComponent(slug).split('-').filter((w) => !/\d/.test(w));
  if (!words.length) return undefined;
  const end = words.findIndex((w) => /^(Defense|Defence|Opening|Game|Gambit|Attack|System)$/.test(w));
  return openingFamily((end >= 0 ? words.slice(0, end + 1) : words.slice(0, 3)).join(' '));
}

function rating(stats: Record<string, unknown>, key: string): number | undefined {
  const v = stats[key] as { last?: { rating?: number } } | undefined;
  return v?.last?.rating;
}

export const chesscom: SourceAdapter = {
  id: 'chesscom',
  label: 'Chess.com',
  world: 'games',
  noun: 'Chess.com username',
  handlePattern: /^[a-z0-9_-]{3,25}$/,
  normalize: (h) => h.trim().replace(/^@/, '').toLowerCase(),
  profileUrl: (h) => `https://www.chess.com/member/${h}`,

  async find(handle): Promise<Profile | null> {
    const p = await fetchJson(`${API}/${encodeURIComponent(handle)}`, playerSchema, { label: LABEL, allow404: true });
    if (!p) return null;
    const stats = (await fetchJson(`${API}/${encodeURIComponent(handle)}/stats`, statsSchema, { label: LABEL, allow404: true }).catch(() => null)) ?? {};
    const parts = [['Blitz', rating(stats, 'chess_blitz')], ['Rapid', rating(stats, 'chess_rapid')], ['Bullet', rating(stats, 'chess_bullet')]]
      .filter(([, r]) => r)
      .map(([n, r]) => `${n} ${r}`);
    return {
      source: 'chesscom', handle: p.username.toLowerCase(), displayName: [p.title, p.name].filter(Boolean).join(' ') || undefined, avatarUrl: p.avatar, url: p.url,
      summary: parts.length ? parts.join(' · ') : 'unrated',
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const arch = await fetchJson(`${API}/${encodeURIComponent(handle)}/games/archives`, archivesSchema, { label: LABEL, allow404: true });
    if (!arch) throw new SourceError('not_found', `No Chess.com player called ${handle}.`);
    const fromKey = from.toISOString().slice(0, 7).replace('-', '/');
    const toKey = to.toISOString().slice(0, 7).replace('-', '/');
    const months = arch.archives.filter((u) => {
      const k = u.match(/(\d{4}\/\d{2})$/)?.[1];
      return k && k >= fromKey && k <= toKey;
    });
    const pages = await mapLimit(months, 3, (u) => fetchJson(u, monthSchema, { label: LABEL, timeoutMs: 20_000 }));
    const me = handle.toLowerCase();
    const games: ChessGame[] = [];
    for (const page of pages) {
      for (const g of page?.games ?? []) {
        const at = new Date(g.end_time * 1000);
        if (at < from || at > to) continue;
        const mine = g.white.username.toLowerCase() === me ? g.white : g.black;
        const opp = mine === g.white ? g.black : g.white;
        const result = mine.result === 'win' ? 'win' : DRAWS.has(mine.result) ? 'draw' : 'loss';
        games.push({
          at: at.toISOString(), url: g.url, result, speed: g.rules && g.rules !== 'chess' ? g.rules : g.time_class,
          myRating: mine.rating, oppRating: opp.rating, oppName: opp.username, opening: openingFromEco(g.eco),
        });
      }
    }
    games.sort((a, b) => a.at.localeCompare(b.at));
    const acts: Activity[] = games.map((g) => ({ source: 'chesscom', type: 'game', at: g.at, url: g.url, title: `vs ${g.oppName}`, count: 1, tags: [g.speed, g.result] }));
    return { activities: acts, coverage: 'full', highlights: chessHighlights('chesscom', games, `https://www.chess.com/member/${handle}`) };
  },
};
