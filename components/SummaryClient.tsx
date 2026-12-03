'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { SOURCE_LABELS } from '@/lib/story';
import type { SourceId } from '@/lib/types';
import { api, fmt } from './api';
import { Progress } from './Progress';
import { useWrap } from './useWrap';
import { NotFound } from './WrapClient';

type Twin = { status: string; message?: string; twin?: { handle: string; source: string | null; tier: string; reasons: string[]; wrapId: string | null } };

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="rounded-full border border-white/25 px-4 py-2 text-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? 'Copied' : label}
    </button>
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
        <p className="text-accent tracking-[0.3em] text-sm font-semibold">PRODUCTIVITY WRAPPED 2026 · SUMMARY</p>
        <h1 className="text-5xl sm:text-7xl font-black break-words">{r.name}</h1>
        <p className="text-2xl sm:text-3xl font-semibold max-w-3xl">{roast ? r.narrative.roast.text : r.narrative.kind.text}</p>
        <div className="flex flex-wrap gap-4 items-center">
          <Link href={`/w/${id}`} className="rounded-full bg-accent text-black font-bold px-6 py-3">Play the story</Link>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-[#FF6B9A]" checked={roast} onChange={(e) => setRoast(e.target.checked)} /> Roast mode (habits only)</label>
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
        <h2 id="ach" className="text-3xl sm:text-4xl font-black">What you achieved</h2>
        {r.achievements.length === 0 && <p className="text-white/60">No public achievements to show yet for this range.</p>}
        <ol className="space-y-5">
          {r.achievements.map((a) => (
            <li key={a.id} className="border-l-4 border-accent pl-4">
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
        <h2 id="score" className="text-3xl sm:text-4xl font-black">Public output score</h2>
        <p className="text-white/70">Private and offline work is invisible here, and activity is not the same as value.</p>
        {r.score.kind === 'not_enough' ? (
          <p className="text-xl">Not enough public data: {r.score.activeDays} active days, and a score needs 10.</p>
        ) : (
          <>
            <p className="text-7xl font-black">{r.score.score} <span className="text-accent">{r.score.grade}</span></p>
            <p className="text-xl">{r.score.gradeText}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm sm:text-base">
                <thead className="text-white/50"><tr><th className="py-2 pr-4">Part</th><th className="pr-4">Inputs</th><th className="pr-4">Formula</th><th className="pr-4">Value</th><th>Points</th></tr></thead>
                <tbody>
                  {r.score.parts.map((p) => (
                    <tr key={p.id} className="border-t border-white/10">
                      <td className="py-2 pr-4 font-semibold">{p.name}</td>
                      <td className="pr-4">{p.inputs}</td>
                      <td className="pr-4 font-mono text-xs sm:text-sm">{p.formula}</td>
                      <td className="pr-4">{p.value.toFixed(3)}</td>
                      <td>{(p.points * p.value).toFixed(1)} / {p.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-white/60 text-sm font-mono">
              s(x,k) = min(1, ln(1+x) / ln(1+k)). Score = sum of points ÷ {r.score.maxRaw} × 100
              {r.score.maxRaw < 100 ? ` (parts your sources can't measure are left out and the rest rescaled)` : ''}. Grades: 85+ S, 70+ A, 55+ B, 40+ C, else D.
            </p>
          </>
        )}
        <p className="text-xl">Archetype: <span className="font-bold">{r.archetype.name}</span>, because {r.archetype.why}.</p>
        <p className="text-white/60">
          {fmt(st.total)} public moves · {fmt(st.activeDays)} active days · {st.activeWeeks} of {st.weeksElapsed} weeks active
          {st.github ? ` · ${fmt(st.github.contributions)} GitHub contributions` : ''}
        </p>
      </section>

      <section aria-labelledby="twin" className="space-y-4">
        <h2 id="twin" className="text-3xl sm:text-4xl font-black">Productivity twin</h2>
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
          <h2 id="share" className="text-3xl sm:text-4xl font-black">Share</h2>
          {!view.claimed && (
            <>
              <p className="text-white/70">This Wrapped is private to this browser and will be deleted after 24 hours. Claim it to keep it, publish it, and join the twin pool.</p>
              <Link href={`/claim/${id}`} className="inline-block rounded-full bg-accent text-black font-bold px-6 py-3">Claim it</Link>
            </>
          )}
          {view.claimed && !view.public && (
            <p>Claimed. <Link href={`/claim/${id}`} className="underline">Publish it</Link> to get a public link and share cards.</p>
          )}
          {view.public && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Copy text={shareUrl} label="Copy public link" />
                <a className="rounded-full border border-white/25 px-4 py-2 text-sm" href={`/api/og/${id}?format=story`} target="_blank">Story card 1080×1920</a>
                <a className="rounded-full border border-white/25 px-4 py-2 text-sm" href={`/api/og/${id}?format=wide`} target="_blank">Wide card 1200×630</a>
                <Copy text={`[![Public output 2026](${origin}/api/badge/${id})](${shareUrl})`} label="Copy README badge" />
              </div>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const o = vsOther.trim().split('/').filter(Boolean).pop(); if (o) router.push(`/vs/${id}/${o}`); }}>
                <input value={vsOther} onChange={(e) => setVsOther(e.target.value)} placeholder="Another public Wrapped link" className="flex-1 bg-white/5 border border-white/15 rounded-lg px-3 py-2" />
                <button className="rounded-lg border border-white/20 px-3 py-2">Compare</button>
              </form>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
