import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ClaimClient } from '@/components/ClaimClient';

export const metadata: Metadata = { title: 'Claim · Productivity Wrapped', robots: { index: false, follow: false } };

export default function ClaimPage({ params }: PageProps<'/claim/[id]'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <ClaimClient params={params} />
    </Suspense>
  );
}
