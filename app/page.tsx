import Link from 'next/link';
import { AliasForm } from '@/components/AliasForm';

export default function Home() {
  return (
    <main className="flex-1 flex flex-col justify-center px-6 sm:px-16 py-16 gap-16">
      <p className="text-accent tracking-[0.3em] text-sm font-semibold">PRODUCTIVITY WRAPPED 2026</p>
      <AliasForm />
      <nav className="flex flex-wrap gap-x-8 gap-y-3 text-mist text-lg">
        <Link href="/apps" className="underline-offset-4 hover:underline">Single-app wraps</Link>
        <Link href="/privacy" className="underline-offset-4 hover:underline">What we collect</Link>
        <Link href="/remove" className="underline-offset-4 hover:underline">Remove my data</Link>
      </nav>
      <p className="text-white/50 max-w-xl">Public data only, from 1 January 2026 to today. No sign-in, no uploads. Nothing is linked to you until you tick it.</p>
    </main>
  );
}
