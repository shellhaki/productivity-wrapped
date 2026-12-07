import Link from 'next/link';
import { AliasForm } from '@/components/AliasForm';
import Aurora from '@/components/Aurora';
import { CityGrid } from '@/components/CityGrid';
import { SampleWrap } from '@/components/SampleWrap';
import { StoryTeaser } from '@/components/StoryTeaser';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const SOURCES = ['GitHub', 'DEV', 'npm', 'Hacker News', 'Codeforces', 'Medium', 'LeetCode'];

export default function Home() {
  return (
    <main className="relative flex-1 flex flex-col justify-center overflow-hidden px-6 sm:px-16 py-12 gap-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px]" aria-hidden="true">
        <CityGrid className="absolute inset-x-0 top-0 mx-auto w-full max-w-6xl opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_100%_at_50%_0%,rgba(245,63,214,0.25),transparent_70%)] motion-reduce:block hidden" />
        <div className="absolute inset-0 motion-reduce:hidden">
          <Aurora colorStops={['#f53fd6', '#ffd249', '#a4f6f8']} amplitude={1.1} speed={0.5} opacity={0.45} />
        </div>
      </div>
      <div className="relative">
        <AliasForm />
        <ul aria-label="Sources read" className="mt-6 flex flex-wrap justify-center gap-2">
          {SOURCES.map((s) => (
            <li key={s}>
              <Badge variant="outline" className="rounded-full font-mono text-xs font-normal">{s}</Badge>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative grid items-start gap-6 lg:grid-cols-2 max-w-5xl w-full mx-auto">
        <SampleWrap />
        <div className="flex flex-col gap-6">
          <ul className="grid gap-px overflow-hidden rounded-2xl border bg-card">
            {[
              ['Every number has proof', 'Tap any figure for its evidence link.'],
              ['Score shows its maths', 'Open formula, inputs on screen.'],
              ['Private until claimed', 'Browser-only, deleted in 24 hours.'],
            ].map(([t, d]) => (
              <li key={t} className="bg-card px-5 py-4">
                <p className="font-bold text-lg leading-snug">{t}</p>
                <p className="text-muted-foreground mt-1">{d}</p>
              </li>
            ))}
          </ul>
          <nav className="flex flex-wrap gap-3 text-base">
            <Button size="sm" className="rounded-full" nativeButton={false} render={<Link href="/apps" />}>Single-app wraps</Button>
            <Button size="sm" variant="outline" className="rounded-full" nativeButton={false} render={<Link href="/privacy" />}>What we collect</Button>
            <Button size="sm" variant="outline" className="rounded-full" nativeButton={false} render={<Link href="/remove" />}>Remove my data</Button>
          </nav>
        </div>
      </div>
      <div className="relative w-full -mx-6 px-6 sm:-mx-16 sm:px-16">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-x-0 bottom-0 overflow-hidden opacity-40 [mask-image:radial-gradient(100%_100%_at_50%_100%,black,transparent)]">
            <div className="flex justify-center">
              {[0, 1, 2, 3, 4].map((n) => (
                <CityGrid key={n} className="w-[480px] shrink-0" />
              ))}
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[560px]">
            <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_100%,rgba(164,246,248,0.16),transparent_70%)] motion-reduce:block hidden" />
            <div className="absolute inset-0 motion-reduce:hidden">
              <Aurora colorStops={['#a4f6f8', '#ffd249', '#f53fd6']} direction="bottom" amplitude={1} speed={0.4} opacity={0.35} />
            </div>
          </div>
        </div>
        <StoryTeaser />
      </div>
    </main>
  );
}

