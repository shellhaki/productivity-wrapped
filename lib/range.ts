/** The wrapped year: 1 January 2026 to now, capped at the end of 2026. */
export const YEAR = 2026;
export const YEAR_START = new Date(Date.UTC(YEAR, 0, 1));
export const YEAR_END = new Date(Date.UTC(YEAR, 11, 31, 23, 59, 59));

export function yearRange(now: Date = new Date()): { from: Date; to: Date } {
  return { from: YEAR_START, to: now < YEAR_END ? now : YEAR_END };
}

/** A complete past year in UTC: 1 January to 31 December. */
export function fullYearRange(year: number): { from: Date; to: Date } {
  return { from: new Date(Date.UTC(year, 0, 1)), to: new Date(Date.UTC(year, 11, 31, 23, 59, 59)) };
}

/**
 * Sources with exact timestamps are fetched with 14 hours of slack either side, so a user far east
 * or west of UTC still gets their local 1 January. Metrics then filter by local date.
 */
export function widen(from: Date, to: Date): { from: Date; to: Date } {
  const h14 = 14 * 3600_000;
  return { from: new Date(from.getTime() - h14), to: new Date(to.getTime() + h14) };
}

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
