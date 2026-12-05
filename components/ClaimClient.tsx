'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { SOURCE_LABELS } from '@/lib/story';
import type { SourceId } from '@/lib/types';
import { api } from './api';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Label } from './ui/label';
import { Skeleton } from './ui/skeleton';
import { useWrap } from './useWrap';
import { NotFound } from './WrapClient';

type Start = { source: 'github' | 'dev'; code: string; verified: boolean; where: string; handle: string };

export function ClaimClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { view, error, reload } = useWrap(id);
  const [code, setCode] = useState<Start | null>(null);
  const [msg, setMsg] = useState('');
  const [unproven, setUnproven] = useState<SourceId[]>([]);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error) return <NotFound message={error} />;
  if (!view) return <main className="flex-1 p-16"><Skeleton className="h-12 w-2/3" /><Skeleton className="mt-4 h-40 w-full" /></main>;
  if (!view.owner) return <NotFound message="Only the browser that made this Wrapped can claim it." />;
  const claimable = (['github', 'dev'] as const).filter((s) => view.handles[s]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    await fn();
    setBusy(false);
  };

  const start = (source: 'github' | 'dev') => run(async () => {
    const r = await api<Start>('/api/claim/start', { body: { wrapId: id, source } });
    if (!r.ok) return setMsg(r.error.message);
    setCode(r.data);
    if (r.data.verified) await reload();
  });
  const verify = (source: string) => run(async () => {
    const r = await api<{ verified: boolean; message?: string }>('/api/claim/verify', { body: { wrapId: id, source } });
    if (!r.ok) return setMsg(r.error.message);
    setMsg(r.data.message ?? '');
    if (r.data.verified) await reload();
  });
  const publish = (pub: boolean, drop?: SourceId[]) => run(async () => {
    const r = await api<{ public: boolean }>(`/api/wrap/${id}/publish`, { body: { public: pub, drop } });
    if (!r.ok) {
      setMsg(r.error.message);
      setUnproven((r.error.unproven as SourceId[]) ?? []);
      return;
    }
    setUnproven([]);
    setMsg(r.data.public ? 'Published. Your summary page is now public.' : 'Unpublished.');
    await reload();
  });
  const twin = (join: boolean) => run(async () => {
    const r = await api<{ joined: boolean }>('/api/twin/join', { body: { wrapId: id, join, adult } });
    setMsg(r.ok ? (r.data.joined ? 'You joined the twin pool. Your twin is recomputed every visit.' : 'You left the twin pool.') : r.error.message);
  });

  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-3xl w-full mx-auto space-y-12">
      <header>
        <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl">Claim your Wrapped</h1>
        <p className="text-muted-foreground mt-3">Prove it&apos;s you. A claim lets you keep it past 24 hours, publish it, and join the twin pool.</p>
      </header>

      {!view.claimed && (
        <section className="space-y-4">
          {claimable.length === 0 && <p>Claims work through a GitHub or DEV bio. <Link href="/" className="underline">Start again</Link> and tick your GitHub or DEV profile.</p>}
          {!code && claimable.map((s) => (
            <Button key={s} disabled={busy} onClick={() => start(s)} className="rounded-full font-bold">
              Claim with {SOURCE_LABELS[s]} @{view.handles[s]}
            </Button>
          ))}
          {code && (
            <div className="space-y-4">
              <p className="text-xl">1. Put this code anywhere in your bio at <span className="font-semibold">{code.where}</span>:</p>
              <p className="font-mono text-3xl sm:text-4xl font-medium text-primary select-all break-all">{code.code}</p>
              <p className="text-xl">2. Then check:</p>
              <Button disabled={busy} onClick={() => verify(code.source)} className="rounded-full font-bold">I&apos;ve added it — verify</Button>
            </div>
          )}
        </section>
      )}

      {view.claimed && (
        <>
          <section className="space-y-4">
            <h2 className="font-display font-black uppercase tracking-tight text-3xl">Public page</h2>
            <p className="text-muted-foreground">Every source on a public page must be claimed, or linked from your claimed profile (for example, your Medium link in your GitHub profile).</p>
            {view.public ? (
              <div className="flex gap-3 flex-wrap">
                <Button className="rounded-full font-bold" nativeButton={false} render={<Link href={`/w/${id}/summary`} />}>View public summary</Button>
                <Button variant="outline" disabled={busy} onClick={() => publish(false)} className="rounded-full">Make private</Button>
              </div>
            ) : (
              <Button disabled={busy} onClick={() => publish(true)} className="rounded-full font-bold">Publish</Button>
            )}
            {unproven.length > 0 && (
              <div className="space-y-2">
                <p>Not proven yet: {unproven.map((s) => `${SOURCE_LABELS[s]} @${view.handles[s]}`).join(', ')}.</p>
                <Button variant="outline" disabled={busy} onClick={() => publish(true, unproven)} className="rounded-full" size="sm">Publish without them</Button>
              </div>
            )}
          </section>
          <section className="space-y-4">
            <h2 className="font-display font-black uppercase tracking-tight text-3xl">Twin pool</h2>
            <p className="text-muted-foreground">Opt-in. We only match people who joined, show only your handle, and never invent users.</p>
            <div className="flex items-center gap-3">
              <Checkbox id="adult" checked={adult} onCheckedChange={(v) => setAdult(v === true)} className="size-5" />
              <Label htmlFor="adult">I am 18 or older</Label>
            </div>
            <div className="flex gap-3 flex-wrap">
              <Button disabled={busy || !adult} onClick={() => twin(true)} className="rounded-full font-bold">Join the twin pool</Button>
              <Button variant="outline" disabled={busy} onClick={() => twin(false)} className="rounded-full">Leave</Button>
            </div>
          </section>
        </>
      )}
      {msg && <p role="status" className="text-lg">{msg}</p>}
      <Link href={`/w/${id}/summary`} className="underline text-muted-foreground">Back to summary</Link>
    </main>
  );
}


