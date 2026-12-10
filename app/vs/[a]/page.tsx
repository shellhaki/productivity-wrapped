import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ChallengeClient } from '@/components/ChallengeClient';

export const metadata: Metadata = { title: 'Challenge · Productivity Wrapped', robots: { index: false, follow: true } };

export default function ChallengePage({ params }: PageProps<'/vs/[a]'>) {
  return (
    <Suspense fallback={<main className="p-16 text-white/50">Loading…</main>}>
      <ChallengeClient params={params} />
    </Suspense>
  );
}
