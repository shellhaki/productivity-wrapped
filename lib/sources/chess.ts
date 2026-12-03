import type { Highlight, SourceId } from '../types';

/** One finished game, from the player's side. Shared by Chess.com and Lichess. */
export type ChessGame = {
  at: string;
  url: string;
  result: 'win' | 'draw' | 'loss';
  speed: string; // blitz, rapid, bullet, daily, classical…
  myRating?: number;
  oppRating?: number;
  oppName?: string;
  opening?: string;
};

const SPEED_LABEL: Record<string, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily', classical: 'Classical', correspondence: 'Correspondence', ultraBullet: 'UltraBullet' };

/** Games are expected oldest first. */
export function chessHighlights(source: SourceId, games: ChessGame[], profileUrl: string): Highlight[] {
  if (!games.length) return [];
  const out: Highlight[] = [];
  const w = games.filter((g) => g.result === 'win').length;
  const d = games.filter((g) => g.result === 'draw').length;
  const l = games.length - w - d;
  out.push({ id: `${source}_games`, source, kind: 'stat', eyebrow: 'Games of chess', weight: 60, value: games.length, unit: games.length === 1 ? 'game' : 'games', sub: `${w} won · ${d} drawn · ${l} lost`, url: profileUrl });

  // Rating climb in the speed played most.
  const bySpeed = new Map<string, ChessGame[]>();
  for (const g of games) if (g.myRating) bySpeed.set(g.speed, [...(bySpeed.get(g.speed) ?? []), g]);
  const [speed, list] = [...bySpeed.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (speed && list && list.length >= 5) {
    out.push({ id: `${source}_rating`, source, kind: 'delta', eyebrow: `${SPEED_LABEL[speed] ?? speed} rating, January to now`, weight: 70, from: list[0].myRating!, to: list[list.length - 1].myRating!, unit: 'rating', url: profileUrl });
  }

  const upset = games
    .filter((g) => g.result === 'win' && g.oppRating && g.myRating)
    .sort((a, b) => (b.oppRating! - b.myRating!) - (a.oppRating! - a.myRating!))[0];
  if (upset && upset.oppRating! - upset.myRating! >= 50) {
    out.push({
      id: `${source}_upset`, source, kind: 'spotlight', eyebrow: 'Giant-killer moment', weight: 75,
      title: `Beat ${upset.oppName ?? 'an opponent'} (${upset.oppRating})`, sub: `${upset.oppRating! - upset.myRating!} points above you`, url: upset.url,
    });
  }

  const openings = new Map<string, number>();
  for (const g of games) if (g.opening) openings.set(g.opening, (openings.get(g.opening) ?? 0) + 1);
  const top = [...openings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  if (top.length >= 2) {
    out.push({ id: `${source}_openings`, source, kind: 'list', eyebrow: 'Your go-to openings', weight: 45, title: 'Openings', items: top.map(([name, n]) => ({ name, value: n, sub: `${n} games` })) });
  }
  return out;
}

/** Opening family: "Sicilian Defense: Najdorf Variation" becomes "Sicilian Defense". */
export function openingFamily(name: string): string {
  return name.split(/[:,]/)[0].trim();
}
