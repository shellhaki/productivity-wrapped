import type { Metadata } from 'next';
import { Suspense } from 'react';
import { VsClient } from '@/components/VsClient';

export const metadata: Metadata = { title: 'Compare · Productivity Wrapped', robots: { index: false, follow: true } };

export default function VsPage({ params }: PageProps<'/vs/[a]/[b]'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <VsClient params={params} />
    </Suspense>
  );
}
