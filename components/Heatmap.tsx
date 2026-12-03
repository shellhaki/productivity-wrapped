type Props = { daily: Record<string, number>; from: string; to: string; accent: string };

const DAY = 86_400_000;

/** A year of days as one light SVG: columns are weeks (Mon-first), rows are weekdays. */
export function Heatmap({ daily, from, to, accent }: Props) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  const values = Object.values(daily).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))] ?? 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (v: number) => (v <= 0 ? 0 : v <= cuts[0] ? 1 : v <= cuts[1] ? 2 : v <= cuts[2] ? 3 : 4);
  const cells: { x: number; y: number; l: number; date: string; v: number }[] = [];
  for (let t = start, i = offset; t <= end; t += DAY, i++) {
    const date = new Date(t).toISOString().slice(0, 10);
    const v = daily[date] ?? 0;
    cells.push({ x: Math.floor(i / 7), y: i % 7, l: level(v), date, v });
  }
  const cols = (cells.at(-1)?.x ?? 0) + 1;
  const opacity = [0.08, 0.35, 0.55, 0.78, 1];
  const label = `Activity heatmap, ${values.length} active days`;
  const rects = (vertical: boolean) =>
    cells.map((c) => (
      <rect key={c.date} x={(vertical ? c.y : c.x) * 12} y={(vertical ? c.x : c.y) * 12} width={10} height={10} rx={2} fill={c.l ? accent : '#ffffff'} fillOpacity={opacity[c.l]}>
        <title>{`${c.date}: ${c.v}`}</title>
      </rect>
    ));
  return (
    <>
      {/* Phones: weeks run down the screen, so cells stay big enough to see. */}
      <svg viewBox={`0 0 ${7 * 12} ${cols * 12}`} className="sm:hidden h-[58vh] w-auto max-w-full" role="img" aria-label={label}>{rects(true)}</svg>
      <svg viewBox={`0 0 ${cols * 12} ${7 * 12}`} className="hidden sm:block w-full h-auto" role="img" aria-label={label}>{rects(false)}</svg>
    </>
  );
}
