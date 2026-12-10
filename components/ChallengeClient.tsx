'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import type { WrapView } from '@/components/useWrap';
import { NotFound } from '@/components/WrapClient';
import { api, fmt } from '@/components/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { parseOpponent } from '@/lib/vs';

/** Challenge landing for one public wrap: shows A's headline stats, takes the opponent. */
export function ChallengeClient({ params }: { params: Promise<{ a: string }> }) {
  const { a } = use(params);
  const router = useRouter();
  const [view, setView] = useState<WrapView | null>(null);
  const [missing, setMissing] = useState(false);
  const [other, setOther] = useState('');
  const [hint, setHint] = useState('');

  useEffect(() => {
    api<WrapView>(`/api/wrap/${a}`).then((r) => {
      if (!r.ok || !r.data.public || !r.data.result) return setMissing(true);
      setView(r.data);
    });
  }, [a]);

  if (missing) return <NotFound message="This Wrapped does not exist or is not public." />;
  if (!view?.result) return <main className="flex-1 p-16"><Skeleton className="h-12 w-2/3" /><Skeleton className="mt-4 h-64 w-full" /></main>;
  const r = view.result;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseOpponent(other);
    if (!id) return setHint('Paste a public Wrapped link or ID.');
    if (id === a) return setHint('That is this same Wrapped — challenge someone else.');
    router.push(`/vs/${a}/${id}`);
  };

  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-4xl w-full mx-auto space-y-8">
      <p className="font-mono text-sm tracking-widest text-muted-foreground">HEAD TO HEAD</p>
      <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl break-words">{r.name} wants a rival</h1>
      <p className="text-xl text-muted-foreground">
        {fmt(r.stats.total)} public moves · {fmt(r.stats.activeDays)} active days
        {r.score.kind === 'score' ? ` · score ${r.score.score} ${r.score.grade}` : ''}. Only public Wraps can play.
      </p>
      <form className="flex gap-2 max-w-2xl" onSubmit={submit}>
        <Input value={other} onChange={(e) => { setOther(e.target.value); setHint(''); }} placeholder="Opponent Wrapped link or ID" aria-label="Opponent Wrapped link or ID" className="flex-1" />
        <Button type="submit">Compare</Button>
      </form>
      {hint && <p role="alert" className="text-destructive">{hint}</p>}
      <p><Link href={`/w/${a}/summary`} className="underline underline-offset-4">Back to {r.name}&rsquo;s summary</Link></p>
    </main>
  );
}
