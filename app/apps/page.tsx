import type { Metadata } from 'next';
import { AppPicker } from '@/components/AppPicker';
import { ADAPTERS, sourceEnabled } from '@/lib/sources';
import { SOURCE_IDS } from '@/lib/types';

export const metadata: Metadata = { title: 'Single-app wraps · Productivity Wrapped' };

export default function AppsPage() {
  const apps = SOURCE_IDS.map((id) => ({ id, label: ADAPTERS[id].label, noun: ADAPTERS[id].noun, enabled: sourceEnabled(id) }));
  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-4xl w-full mx-auto">
      <p className="text-accent tracking-[0.3em] text-sm font-semibold">SINGLE-APP WRAPS</p>
      <h1 className="text-4xl sm:text-6xl font-black mt-3">One app, one story.</h1>
      <p className="text-white/60 mt-3 max-w-2xl">A short wrap from one platform&apos;s public data. No score, no twin, nothing stored beyond a 6-hour cache.</p>
      <AppPicker apps={apps} />
    </main>
  );
}
