'use client';

import { use, useEffect, useState } from 'react';
import type { Slide } from '@/lib/story';
import { api } from './api';
import { StoryPlayer } from './StoryPlayer';
import { NotFound } from './WrapClient';

type AppWrap = { slides: Slide[]; note: string | null };

export function AppWrapClient({ params }: { params: Promise<{ source: string; handle: string }> }) {
  const { source, handle } = use(params);
  const [data, setData] = useState<AppWrap | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    api<AppWrap>('/api/app-wrap', { body: { source, handle: decodeURIComponent(handle), tz } }).then((r) => (r.ok ? setData(r.data) : setError(r.error.message)));
  }, [source, handle]);
  if (error) return <NotFound message={error} />;
  if (!data) return <main className="flex-1 p-16 text-white/50 animate-pulse">Reading public activity…</main>;
  return <StoryPlayer slides={data.slides} closeHref="/apps" />;
}
