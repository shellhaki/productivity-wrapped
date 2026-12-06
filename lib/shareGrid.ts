const DAY = 86_400_000;

/**
 * Year cells for the share-card grid, Monday-first with leading blanks.
 * Never throws: bad dates yield an empty grid instead of a 500.
 */
export function gridCells(daily: Record<string, number>, from: string, to: string): Array<number | null> {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  const cells: Array<number | null> = Array(Number.isFinite(offset) && offset >= 0 ? offset : 0).fill(null);
  for (let t = start; t <= end; t += DAY) cells.push(daily[new Date(t).toISOString().slice(0, 10)] ?? 0);
  return cells;
}
