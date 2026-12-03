import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FindClient } from '@/components/FindClient';
import { enabledSources } from '@/lib/sources';

export const metadata: Metadata = { title: 'Find your profiles · Productivity Wrapped', robots: { index: false, follow: false } };

export default function FindPage({ params }: PageProps<'/find/[alias]'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <FindClient params={params} sources={enabledSources()} />
    </Suspense>
  );
}
