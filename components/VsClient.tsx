'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { MONTHS } from '@/lib/metrics';
import { api, fmt } from './api';
import { Skeleton } from './ui/skeleton';
import { Table, TableBody, TableCell, TableRow } from './ui/table';
import type { WrapView } from './useWrap';
import { NotFound } from './WrapClient';

export function VsClient({ params }: { params: Promise<{ a: string; b: string }> }) {
  const { a, b } = use(params);
  const [views, setViews] = useState<[WrapView, WrapView] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([api<WrapView>(`/api/wrap/${a}`), api<WrapView>(`/api/wrap/${b}`)]).then(([x, y]) => {
      if (!x.ok || !y.ok) return setError('Both Wrapped must exist and be public to compare.');
      if (!x.data.public || !y.data.public) return setError('Both Wrapped must be claimed and public to compare.');
      setViews([x.data, y.data]);
    });
  }, [a, b]);
  if (error) return <NotFound message={error} />;
  if (!views) return <main className="flex-1 p-16"><Skeleton className="h-12 w-2/3" /><Skeleton className="mt-4 h-64 w-full" /></main>;
  const [x, y] = views.map((v) => v.result!);
  if (!x || !y) return <NotFound message="One of these Wrapped is still loading." />;
  const rows: [string, (r: typeof x) => string][] = [
    ['Public moves', (r) => fmt(r.stats.total)],
    ['Active days', (r) => fmt(r.stats.activeDays)],
    ['Active weeks', (r) => `${r.stats.activeWeeks} / ${r.stats.weeksElapsed}`],
    ['Longest streak', (r) => (r.stats.longestStreak ? `${r.stats.longestStreak.days} days` : '—')],
    ['Best month', (r) => (r.stats.bestMonth ? MONTHS[r.stats.bestMonth.month] : '—')],
    ['Archetype', (r) => r.archetype.name],
    ['Public output score', (r) => (r.score.kind === 'score' ? `${r.score.score} ${r.score.grade}` : 'not enough data')],
  ];
  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-4xl w-full mx-auto">
      <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl break-words">
        <Link href={`/w/${a}/summary`} className="underline decoration-accent underline-offset-8">{x.name}</Link> <span className="text-muted-foreground">vs</span> <Link href={`/w/${b}/summary`} className="underline decoration-accent underline-offset-8">{y.name}</Link>
      </h1>
      <Table className="mt-10 text-lg sm:text-2xl">
        <TableBody>
          {rows.map(([label, f]) => (
            <TableRow key={label}>
              <TableCell className="py-4 text-right font-bold w-1/3 tnum">{f(x)}</TableCell>
              <TableCell className="py-4 text-center text-muted-foreground text-sm sm:text-base">{label}</TableCell>
              <TableCell className="py-4 font-bold w-1/3 tnum">{f(y)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-muted-foreground mt-8">Public data only. Activity is not the same as value.</p>
    </main>
  );
}
