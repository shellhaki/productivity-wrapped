import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AppWrapClient } from '@/components/AppWrapClient';

export const metadata: Metadata = { title: 'Single-app wrap · Productivity Wrapped', robots: { index: false, follow: false } };

export default function AppWrapPage({ params }: PageProps<'/apps/[source]/[handle]'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <AppWrapClient params={params} />
    </Suspense>
  );
}
