import type { Metadata } from 'next';
import { RemoveClient } from '@/components/RemoveClient';

export const metadata: Metadata = { title: 'Remove my data · Productivity Wrapped', robots: { index: false, follow: false } };

export default function RemovePage() {
  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-3xl w-full mx-auto space-y-8">
      <h1 className="text-4xl sm:text-6xl font-black">Remove my data</h1>
      <p className="text-lg text-white/70">Prove you own a GitHub or DEV profile with a one-time code in its bio. We then delete every Wrapped that includes it, clear our cache, and block future lookups of it. Profiles your bio or links point to (for example your Medium or npm page) are removed and blocked too.</p>
      <RemoveClient />
    </main>
  );
}
