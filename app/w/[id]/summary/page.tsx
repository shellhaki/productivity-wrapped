import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SummaryClient } from '@/components/SummaryClient';

export const metadata: Metadata = { title: 'Summary · Productivity Wrapped', robots: { index: false, follow: false } };

export default function SummaryPage({ params }: PageProps<'/w/[id]/summary'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <SummaryClient params={params} />
    </Suspense>
  );
}
