'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api } from './api';
import { Skeleton } from './ui/skeleton';
import { Table, TableBody, TableCell, TableRow } from './ui/table';
import { compareRows } from '@/lib/vs';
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
  const rows = compareRows(x, y);
  const cell = (side: 'a' | 'b', v: string, w: 'a' | 'b' | null) => (
    <TableCell className={`py-4 tnum ${side === 'a' ? 'text-right' : ''} ${w === null ? '' : w === side ? 'font-black text-foreground' : 'font-normal text-muted-foreground'}`}>
      {v}
    </TableCell>
  );
  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-4xl w-full mx-auto">
      <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl break-words">
        <Link href={`/w/${a}/summary`} className="underline decoration-accent underline-offset-8">{x.name}</Link> <span className="text-muted-foreground">vs</span> <Link href={`/w/${b}/summary`} className="underline decoration-accent underline-offset-8">{y.name}</Link>
      </h1>
      <Table className="mt-10 text-lg sm:text-2xl">
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.label}>
              {cell('a', r.a, r.winner)}
              <TableCell className="py-4 text-center text-muted-foreground text-sm sm:text-base">{r.label}</TableCell>
              {cell('b', r.b, r.winner)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-muted-foreground mt-8">Public data only. Activity is not the same as value.</p>
    </main>
  );
}
