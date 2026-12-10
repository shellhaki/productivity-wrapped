'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { SOURCE_LABELS } from '@/lib/story';
import type { SourceId } from '@/lib/types';
import { api, fmt } from './api';
import { DevPublisher } from './DevPublisher';
import { FilmstripButton } from './FilmstripButton';
import { Progress } from './Progress';
import { Separator } from './ui/separator';
import { ShareCardPicker } from './ShareCardPicker';
import { devMarkdown } from '@/lib/devMarkdown';
import { fmtDelta } from '@/lib/yoy';
import { slideContent } from '@/lib/slideContent';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { useWrap } from './useWrap';
import { NotFound } from './WrapClient';

type Twin = { status: string; message?: string; twin?: { handle: string; source: string | null; tier: string; reasons: string[]; wrapId: string | null } };

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      className="rounded-full"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? 'Copied' : label}
    </Button>
  );
}

export function SummaryClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { view, error } = useWrap(id);
  const [twin, setTwin] = useState<Twin | null>(null);
  const [roast, setRoast] = useState(false);
  const [vsOther, setVsOther] = useState('');
  const router = useRouter();
  useEffect(() => {
    if (view?.claimed) api<Twin>(`/api/twin/${id}`).then((r) => setTwin(r.ok ? r.data : null));
  }, [id, view?.claimed]);

  if (error) return <NotFound message={error} />;
  if (!view) return <main className="flex-1 p-16 text-white/50">Loading…</main>;
  if (!view.result) return <Progress view={view} />;
  const r = view.result;
  const st = r.stats;
  // Rendered only after the client fetch, so window exists here.
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const shareUrl = `${origin}/w/${id}/summary`;

  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-4xl w-full mx-auto space-y-16">
      <header className="space-y-4">
        <p className="font-mono text-sm text-muted-foreground">Summary · tap any figure for its evidence</p>
        <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-5xl sm:text-7xl break-words">{r.name}</h1>
        <p className="text-2xl sm:text-3xl font-semibold max-w-3xl">{roast ? r.narrative.roast.text : r.narrative.kind.text}</p>
        <div className="flex flex-wrap gap-4 items-center">
          <Button className="rounded-full font-bold" nativeButton={false} render={<Link href={`/w/${id}`} />}>Play the story</Button>
          <div className="flex items-center gap-2">
            <Checkbox id="roast" checked={roast} onCheckedChange={(v) => setRoast(v === true)} className="size-5" />
            <Label htmlFor="roast">Roast mode (habits only)</Label>
          </div>
        </div>
        <ul className="text-white/60 text-sm space-y-1">
          {(Object.keys(view.progress) as SourceId[]).map((s) => (
            <li key={s}>
              {SOURCE_LABELS[s]} @{view.handles[s]}: {view.progress[s] === 'ok' ? (st.coverage[s]?.coverage === 'partial' ? `partial. ${st.coverage[s]?.note ?? ''}` : 'complete') : view.messages[s] ?? view.progress[s]}
            </li>
          ))}
        </ul>
      </header>

      <section aria-labelledby="ach" className="space-y-6">
        <h2 id="ach" className="font-display text-4xl sm:text-5xl font-semibold uppercase tracking-tight">What you achieved</h2>
        {r.achievements.length === 0 && <p className="text-white/60">No public achievements to show yet for this range.</p>}
        <ol className="divide-y divide-white/10 border-y border-white/10">
          {r.achievements.map((a) => (
            <li key={a.id} className="py-4">
              <p className="text-xl font-bold">{a.title}</p>
              <p className="text-white/80">{a.detail}</p>
              {a.evidence.length > 0 && (
                <p className="text-sm text-white/50 mt-1">
                  Evidence:{' '}
                  {a.evidence.map((e, i) => (
                    <span key={i}>
                      {i > 0 && ', '}
                      {e.url ? <a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="underline">{e.text}</a> : e.text}
                    </span>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="score" className="space-y-6">
        <h2 id="score" className="font-display text-4xl sm:text-5xl font-semibold uppercase tracking-tight">Public output score</h2>
        <p className="text-white/70">Private and offline work is invisible here, and activity is not the same as value.</p>
        {r.score.kind === 'not_enough' ? (
          <p className="text-xl">Not enough public data: {r.score.activeDays} active days, and a score needs 10.</p>
        ) : (
          <>
            <p className="tnum font-display font-black text-7xl">{r.score.score} <span className="text-accent">{r.score.grade}</span></p>
            <p className="text-xl">{r.score.gradeText}</p>
            <Table>
              <TableHeader><TableRow><TableHead>Part</TableHead><TableHead>Inputs</TableHead><TableHead>Formula</TableHead><TableHead>Value</TableHead><TableHead>Points</TableHead></TableRow></TableHeader>
              <TableBody>
                {r.score.parts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-semibold">{p.name}</TableCell>
                    <TableCell>{p.inputs}</TableCell>
                    <TableCell className="font-mono text-xs sm:text-sm">{p.formula}</TableCell>
                    <TableCell className="tnum">{p.value.toFixed(3)}</TableCell>
                    <TableCell className="tnum">{(p.points * p.value).toFixed(1)} / {p.points}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="text-white/60 text-sm font-mono">
              s(x,k) = min(1, ln(1+x) / ln(1+k)). Score = sum of points ÷ {r.score.maxRaw} × 100
              {r.score.maxRaw < 100 ? ` (parts your sources can't measure are left out and the rest rescaled)` : ''}. Grades: 85+ S, 70+ A, 55+ B, 40+ C, else D.
            </p>
          </>
        )}
        <p className="text-xl">Archetype: <span className="font-bold">{r.archetype.name}</span>, because {r.archetype.why}.</p>
        <p className="text-white/60">
          {fmt(st.total)} public moves · {fmt(st.activeDays)} active days · {st.activeWeeks} of {st.weeksElapsed} weeks active
          {st.github ? ` · ${fmt(st.github.contributions)} GitHub contributions${st.github.restricted > 0 ? ` (+${fmt(st.github.restricted)} private, count only)` : ''}` : ''}
        </p>
      </section>

      {r.yoy && (
        <section aria-labelledby="yoy" className="space-y-4">
          <h2 id="yoy" className="font-display text-4xl sm:text-5xl font-semibold uppercase tracking-tight">Versus last year</h2>
          <p className="text-xl">
            {fmtDelta(r.yoy.dTotal)} public moves · {fmtDelta(r.yoy.dActiveDays)} active days
            {r.yoy.dScore === null ? '' : ` · ${fmtDelta(r.yoy.dScore)} points`} vs 2025.
          </p>
          <p className="text-white/60">
            Longest streak {fmtDelta(r.yoy.dStreakDays)} days. Computed from both years&apos; public data.
          </p>
        </section>
      )}

      <section aria-labelledby="twin" className="space-y-4">
        <h2 id="twin" className="font-display text-4xl sm:text-5xl font-semibold uppercase tracking-tight">Productivity twin</h2>
        {!view.claimed && <p className="text-white/70">Claim your Wrapped to join the opt-in twin pool.</p>}
        {twin?.status === 'match' && twin.twin && (
          <div className="space-y-2">
            <p className="text-3xl font-bold">{twin.twin.handle} <span className="text-base text-white/60">{twin.twin.source ? SOURCE_LABELS[twin.twin.source as SourceId] : ''} · {twin.twin.tier} match</span></p>
            <ul>{twin.twin.reasons.map((x) => <li key={x}>• {x}</li>)}</ul>
            {twin.twin.wrapId && <Link className="underline" href={`/vs/${id}/${twin.twin.wrapId}`}>Compare side by side</Link>}
          </div>
        )}
        {twin?.status === 'none' && <p>{twin.message}</p>}
        {twin?.status === 'not_eligible' && <p>The twin pool needs at least 20 active days.</p>}
        {twin?.status === 'not_joined' && view.owner && <Link className="underline" href={`/claim/${id}`}>Join the twin pool</Link>}
      </section>

      {view.owner && (
        <section aria-labelledby="share" className="space-y-4">
          <h2 id="share" className="font-display text-4xl sm:text-5xl font-semibold uppercase tracking-tight">Share</h2>
          {!view.claimed && (
            <>
              <p className="text-white/70">This Wrapped is private to this browser and will be deleted after 24 hours. Claim it to keep it, publish it, and join the twin pool.</p>
              <Button className="rounded-full font-bold" nativeButton={false} render={<Link href={`/claim/${id}`} />}>Claim it</Button>
            </>
          )}
          {view.claimed && !view.public && (
            <p>Claimed. <Link href={`/claim/${id}`} className="underline">Publish it</Link> to get a public link and share cards.</p>
          )}
          {view.public && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Copy text={shareUrl} label="Copy public link" />
                <Copy text={`${origin}/vs/${id}/`} label="Copy challenge link" />
                <Button variant="outline" size="sm" className="rounded-full" nativeButton={false} render={<a href={`/api/og/${id}?format=story`} target="_blank" />}>Story card 1080×1920</Button>
                <Button variant="outline" size="sm" className="rounded-full" nativeButton={false} render={<a href={`/api/og/${id}?format=wide`} target="_blank" />}>Wide card 1200×630</Button>
                <Copy text={`[![Public output 2026](${origin}/api/badge/${id})](${shareUrl})`} label="Copy README badge" />
                <Copy text={`[![${r.name} Wrapped 2026](${origin}/api/badge/${id}/card)](${shareUrl})`} label="Copy stat card" />
              </div>
              <FilmstripButton wrapId={id} count={r.slides.length} />
              <Collapsible className="max-w-2xl">
                <CollapsibleTrigger className="cursor-pointer font-mono text-sm text-muted-foreground">Per-slide cards ({r.slides.length})</CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <ul className="divide-y divide-white/10 border-y border-white/10">
                    {r.slides.map((s, i) => (
                      <li key={i} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-sm"><span className="tnum font-mono text-muted-foreground">{i + 1}.</span> {slideContent(s, r.name).title.toLowerCase()}</span>
                        <span className="flex gap-3 text-sm">
                          <a className="underline underline-offset-4" href={`/api/og/${id}?slide=${i}&format=wide`} target="_blank" rel="noopener">wide</a>
                          <a className="underline underline-offset-4" href={`/api/og/${id}?slide=${i}&format=story`} target="_blank" rel="noopener">story</a>
                        </span>
                      </li>
                    ))}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
              <Separator className="max-w-2xl" />
              <ShareCardPicker wrapId={id} result={r} />
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const o = vsOther.trim().split('/').filter(Boolean).pop(); if (o) router.push(`/vs/${id}/${o}`); }}>
                <Input value={vsOther} onChange={(e) => setVsOther(e.target.value)} placeholder="Another public Wrapped link" className="flex-1" />
                <Button variant="outline">Compare</Button>
              </form>
            </div>
          )}
          {(() => { const d = devMarkdown(r, origin, id); return <DevPublisher title={d.title} markdown={d.body} />; })()}
        </section>
      )}
    </main>
  );
}


