'use client';

import Link from 'next/link';
import { use } from 'react';
import { Progress } from './Progress';
import { StoryPlayer } from './StoryPlayer';
import { useWrap } from './useWrap';

export function NotFound({ message }: { message: string }) {
  return (
    <main className="flex-1 flex flex-col justify-center px-6 sm:px-16 gap-6 max-w-3xl">
      <h1 className="text-4xl sm:text-6xl font-black">Can&apos;t open this Wrapped</h1>
      <p className="text-xl text-white/70">{message}</p>
      <Link href="/" className="w-fit rounded-full bg-accent text-black font-bold px-6 py-3">Make your own</Link>
    </main>
  );
}

export function WrapClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { view, error } = useWrap(id);
  if (error) return <NotFound message={error} />;
  if (!view) return <main className="flex-1 p-16 text-white/50">Loading…</main>;
  if (!view.result) return <Progress view={view} />;
  return <StoryPlayer slides={view.result.slides} wrapId={id} owner={view.owner} claimed={view.claimed} isPublic={view.public} closeHref={`/w/${id}/summary`} />;
}
