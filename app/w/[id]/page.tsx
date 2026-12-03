import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WrapClient } from '@/components/WrapClient';

export const metadata: Metadata = { title: 'Your Wrapped · Productivity Wrapped', robots: { index: false, follow: false } };

export default function WrapPage({ params }: PageProps<'/w/[id]'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <WrapClient params={params} />
    </Suspense>
  );
}
