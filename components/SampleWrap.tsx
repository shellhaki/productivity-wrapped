import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

const ROWS: Array<[string, string]> = [
  ['Best month — March', '214'],
  ['Longest streak', '19 days'],
  ['Top repo — night-owl', '★ 128'],
  ['Public output score', '82 S'],
];

/** Synthetic demo preview. Every figure here is illustrative, never a claim. */
export function SampleWrap() {
  return (
    <Card className="relative overflow-hidden rounded-2xl border-0 bg-candy-yellow text-candy-ink">
      <CardHeader className="flex flex-row items-center justify-between px-5 pt-4 pb-0">
        <span className="font-mono text-xs tracking-widest">SAMPLE WRAP</span>
        <span className="font-mono text-xs opacity-60">synthetic demo</span>
      </CardHeader>
      <CardContent className="px-5 pb-5 pt-2">
        <div className="font-display font-black uppercase leading-none tracking-tight text-7xl">
          1,482 <span className="text-2xl">moves</span>
        </div>
        <p className="mt-1 font-mono text-sm opacity-70">128 active days · 6 languages</p>
        <ul className="mt-3">
          {ROWS.map(([k, v], i) => (
            <li key={k}>
              {i > 0 && <Separator className="bg-black/10" />}
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <span className="font-semibold">{k}</span>
                <span className="tnum font-mono font-medium">{v}</span>
              </div>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="mt-4 rounded-full border-black/25 bg-transparent text-candy-ink hover:bg-black/5 hover:text-candy-ink" nativeButton={false} render={<Link href="/apps" />}>
          Browse single-app wraps
        </Button>
      </CardContent>
    </Card>
  );
}


