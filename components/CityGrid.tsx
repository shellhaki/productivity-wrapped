/** Night-city contribution field: crisp blocks, denser toward the center street. Pure geometry. */
export function CityGrid({ className = '' }: { className?: string }) {
  const cols = 30;
  const rows = 10;
  const cells: { x: number; y: number; l: number }[] = [];
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const cx = (x - cols / 2) / (cols / 2);
      const cy = (y - rows / 2) / (rows / 2);
      const d = Math.sqrt(cx * cx + cy * cy);
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const r = h - Math.floor(h);
      const lit = r > d * 0.75;
      const l = !lit ? 0 : r > 0.93 ? 4 : r > 0.85 ? 3 : r > 0.75 ? 2 : 1;
      cells.push({ x, y, l });
    }
  }
  const fill = ['#14243f', '#0e4429', '#006d32', '#26a641', '#39d353'];
  const op = [0.5, 0.55, 0.7, 0.85, 1];
  return (
    <svg viewBox={`0 0 ${cols * 14} ${rows * 14}`} className={className} aria-hidden="true" focusable="false">
      {cells.map((c, i) => (
        <rect
          key={i}
          x={c.x * 14}
          y={c.y * 14}
          width={11}
          height={11}
          rx={2.5}
          fill={fill[c.l]}
          fillOpacity={op[c.l]}
        />
      ))}
    </svg>
  );
}
