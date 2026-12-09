'use client';

import { AudioLines, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { MONTHS, WEEKDAYS } from '@/lib/metrics';
import { YEAR } from '@/lib/range';
import { fmtDelta } from '@/lib/yoy';
import type { Slide } from '@/lib/story';
import { api, fmt } from './api';
import { Num } from './Evidence';
import { Heatmap } from './Heatmap';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Label } from './ui/label';

type Ctx = { wrapId?: string; owner?: boolean; claimed?: boolean; isPublic?: boolean; field: string };

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="h-full w-full flex flex-col justify-safe-center overflow-y-auto px-7 sm:px-16 pt-20 pb-10 gap-6 text-candy-ink">
      <h2 className="s-anim font-display font-black uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl max-w-4xl">
        {title}
      </h2>
      {children}
    </div>
  );
}
const Big = ({ children }: { children: ReactNode }) => (
  <div className="s-anim font-display font-black uppercase leading-[0.88] tracking-tight text-[22vw] sm:text-[9rem]">{children}</div>
);
const Line = ({ children }: { children: ReactNode }) => <p className="s-anim text-2xl sm:text-4xl font-semibold leading-tight max-w-3xl">{children}</p>;
const Small = ({ children }: { children: ReactNode }) => <p className="s-anim text-candy-ink/60 text-base sm:text-lg max-w-2xl">{children}</p>;
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function Guess({ s }: { s: Extract<Slide, { kind: 'guess' }> }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <Frame title="Which month was your busiest?">
      <div className="s-anim grid grid-cols-3 sm:grid-cols-4 gap-2 max-w-2xl" data-noswipe>
        {MONTHS.map((m, i) => {
          const done = pick !== null;
          const right = done && i === s.answer;
          const wrong = done && i === pick && pick !== s.answer;
          return (
            <Button
              key={m}
              variant="outline"
              disabled={done}
              aria-pressed={pick === i}
              onClick={(e) => { e.stopPropagation(); setPick(i); }}
              className={`rounded-xl py-6 text-lg font-bold border-black/25 bg-transparent text-candy-ink hover:bg-black/5 hover:text-candy-ink ${right ? 'bg-candy-ink text-white hover:bg-candy-ink hover:text-white border-transparent' : ''} ${wrong ? 'line-through opacity-60' : ''} ${done && !right && !wrong ? 'opacity-40' : ''}`}
            >
              {m.slice(0, 3)}
            </Button>
          );
        })}
      </div>
      {pick !== null && <Line>{pick === s.answer ? 'Spot on. You know yourself.' : `It was ${MONTHS[s.answer]}.`}</Line>}
    </Frame>
  );
}

function Sentence({ s }: { s: Extract<Slide, { kind: 'sentence' }> }) {
  const [roast, setRoast] = useState(false);
  const n = roast ? s.roast : s.kind_;
  return (
    <Frame title="Your year in one sentence">
      <p className="s-anim font-display font-black uppercase leading-[0.95] tracking-tight text-[clamp(1.5rem,3.5vh+1rem,3rem)] max-w-5xl">{n.text}</p>
      <div className="s-anim flex items-center gap-3 w-fit" data-noswipe>
        <Checkbox id="roast" checked={roast} onCheckedChange={(v) => setRoast(v === true)} className="size-6 border-black/40 data-[state=checked]:bg-candy-ink data-[state=checked]:text-white" />
        <Label htmlFor="roast" className="text-lg text-candy-ink">Roast me (habits only)</Label>
      </div>
    </Frame>
  );
}

type TwinState = { status: string; message?: string; twin?: { handle: string; source: string | null; tier: string; reasons: string[]; wrapId: string | null } };

function Twin({ ctx }: { s: Extract<Slide, { kind: 'twin' }>; ctx: Ctx }) {
  const [t, setT] = useState<TwinState | null>(null);
  useEffect(() => {
    if (!ctx.wrapId) return;
    api<TwinState>(`/api/twin/${ctx.wrapId}`).then((r) => setT(r.ok ? r.data : { status: 'error', message: r.error.message }));
  }, [ctx.wrapId]);
  return (
    <Frame title="Productivity twin">
      {!t && <Line>Looking for your twin…</Line>}
      {t?.status === 'match' && t.twin && (
        <>
          <Big>{t.twin.handle}</Big>
          <Line>{t.twin.tier === 'strong' ? 'Strong match.' : 'Good match.'}</Line>
          <ul className="s-anim divide-y divide-black/10 border-y border-black/10 max-w-2xl text-xl sm:text-2xl">
            {t.twin.reasons.map((r) => <li key={r} className="py-2">{r}</li>)}
          </ul>
        </>
      )}
      {t?.status === 'none' && <Line>{t.message}</Line>}
      {t?.status === 'not_joined' && (
        <>
          <Line>Find someone who works like you. The pool is opt-in and only matches people who joined.</Line>
          {ctx.owner && <Button onClick={stop} className="s-anim w-fit rounded-full px-6 py-3 font-bold" nativeButton={false} render={<Link href={`/claim/${ctx.wrapId}`} />}>Join the twin pool</Button>}
        </>
      )}
      {t?.status === 'not_eligible' && <Line>The twin pool needs at least 20 active days.</Line>}
      {t?.status === 'error' && <Line>{t.message}</Line>}
    </Frame>
  );
}

export function SlideView({ s, ctx }: { s: Slide; ctx: Ctx }) {
  switch (s.kind) {
    case 'intro': {
      const cells = [1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1];
      return (
        <div className="h-full w-full flex flex-col justify-between px-7 sm:px-10 pt-20 pb-8">
          <div className="s-anim flex items-center justify-between font-mono text-xs tracking-widest">
            <span>■ PRODUCTIVITY WRAPPED</span>
            <Badge variant="outline" className="rounded-full border-candy-ink/60 text-candy-ink font-mono text-xs tracking-widest">
              <AudioLines size={14} aria-hidden="true" /> {s.archetype.toUpperCase()}
            </Badge>
          </div>
          <p className="s-anim font-display font-black uppercase leading-[0.85] tracking-tight text-[clamp(4.5rem,22vw,9.5rem)]">{YEAR}</p>
          <div className="s-anim flex items-end gap-5">
            <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
              {cells.map((c, n) => (
                <span key={n} className="size-5 rounded-[5px] sm:size-6" style={{ background: c ? '#0a0a0a' : 'rgba(10,10,10,0.15)' }} />
              ))}
            </div>
            <div className="size-24 rounded-3xl bg-success sm:size-28" style={{ transform: 'rotate(8deg)', boxShadow: '8px 8px 0 #0a0a0a' }} aria-hidden="true" />
          </div>
          <div className="s-anim">
            <p className="font-display font-black uppercase leading-[0.95] tracking-tight text-3xl sm:text-4xl max-w-xs">
              Your year in public is ready.
            </p>
            <div className="mt-3 flex items-end justify-between">
              <p className="font-mono text-xs tracking-widest opacity-70">@{s.name}<br />{YEAR} EDITION</p>
              <p className="font-mono text-xs tracking-widest">TAP <ArrowRight size={14} className="inline" aria-hidden="true" /></p>
            </div>
          </div>
        </div>
      );
    }
    case 'guess':
      return <Guess s={s} />;
    case 'total':
      return (
        <Frame title="Total public activity">
          <Big><Num title="Total public activity" items={s.bySource.map((b) => ({ text: `${b.label}: ${fmt(b.count)}` }))}>{fmt(s.total)}</Num></Big>
          <Line>{s.partial ? 'At least that many ' : ''}public moves over <Num title="Active days" items={[{ text: `${s.activeDays} days with at least one public action` }]}>{fmt(s.activeDays)}</Num> active days.</Line>
          {s.restricted > 0 && <Small>Plus {fmt(s.restricted)} in private repos — count only, details stay on GitHub.</Small>}
          <p className="s-anim font-mono text-sm text-candy-ink/60">{s.bySource.map((b) => `${b.label} ${fmt(b.count)}`).join(' · ')}</p>
        </Frame>
      );
    case 'heatmap':
      return (
        <Frame title="Every day of your year">
          <div className="s-anim"><Heatmap daily={s.daily} from={s.from} to={s.to} accent="#0a0a0a" paper="#0a0a0a" emptyOpacity={0.12} /></div>
          <Small>Each block is a day. Solid means loud.</Small>
        </Frame>
      );
    case 'bestMonth':
      return (
        <Frame title="Your best month">
          <Big>{MONTHS[s.month]}</Big>
          <Line><Num title={`${MONTHS[s.month]} total`} items={[{ text: `${fmt(s.count)} of your year's activity, ${Math.round(s.share * 100)}%` }]}>{fmt(s.count)}</Num> moves, {Math.round(s.share * 100)}% of your year.</Line>
        </Frame>
      );
    case 'yoy': {
      const d = s.yoy;
      return (
        <Frame title="Versus last year">
          <Big><Num title="Year-over-year moves" items={[{ text: `${fmtDelta(d.dTotal)} moves vs 2025` }]}>{fmtDelta(d.dTotal)}</Num></Big>
          <Line>{fmtDelta(d.dActiveDays)} active days{d.dScore === null ? '' : <>, <Num title="Year-over-year score" items={[{ text: `${fmtDelta(d.dScore)} points vs 2025` }]}>{fmtDelta(d.dScore)}</Num> points</>} vs 2025.</Line>
          <Small>Longest streak {fmtDelta(d.dStreakDays)} days. Computed from both years&apos; public data.</Small>
        </Frame>
      );
    }
    case 'weekday': {
      const max = Math.max(...s.weekday, 1);
      const top = s.weekday.indexOf(max);
      return (
        <Frame title={`${WEEKDAYS[top]} is your day`}>
          <div className="s-anim flex items-end gap-2 h-56 max-w-xl" aria-label="Activity by weekday">
            {s.weekday.map((v, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full rounded-t-md bg-candy-ink" style={{ height: `${Math.max(4, (v / max) * 200)}px`, opacity: i === top ? 1 : 0.25 }} title={`${WEEKDAYS[i]}: ${v}`} />
                <span className="font-mono text-sm text-candy-ink/60">{WEEKDAYS[i].slice(0, 1)}</span>
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    case 'lateNight':
      return (
        <Frame title="Late-night moment">
          <Big><Num title="Latest after-midnight moment" items={[{ text: `${s.date} at ${s.time}`, url: s.url }]}>{s.time}</Num></Big>
          <Line>On {new Date(`${s.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}, you were still at it. {s.count > 1 ? `${fmt(s.count)} things happened between midnight and 5am.` : ''}</Line>
        </Frame>
      );
    case 'topProject':
      return (
        <Frame title="Top project">
          <p className="s-anim font-display font-black uppercase leading-[0.9] tracking-tight text-6xl sm:text-8xl break-all">{s.repo.name}</p>
          <Line><Num title={s.repo.name} items={[{ text: s.repo.name, url: s.repo.url }]}>{fmt(s.repo.value)}</Num> commits this year.</Line>
        </Frame>
      );
    case 'languages':
      return (
        <Frame title="Languages">
          <ul className="s-anim divide-y divide-black/10 border-y border-black/10 max-w-2xl">
            {s.languages.map((l) => (
              <li key={l.name} className="py-3">
                <div className="flex justify-between text-2xl sm:text-3xl font-bold"><span>{l.name}{s.proven && l.isNew ? <span className="ml-3 text-sm align-middle rounded-full px-2 py-0.5 bg-candy-ink text-white font-mono">new since 2025</span> : null}</span><span className="tnum">{Math.round(l.share * 100)}%</span></div>
                <div className="mt-2 h-2 rounded-full bg-black/10"><div className="h-2 rounded-full bg-candy-ink" style={{ width: `${Math.max(2, l.share * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
        </Frame>
      );
    case 'reposplit': {
      const splitTotal = s.repos.reduce((n, r) => n + r.value, 0);
      return (
        <Frame title="Where your code went">
          <ul className="s-anim divide-y divide-black/10 border-y border-black/10 max-w-2xl">
            {s.repos.map((r) => {
              const share = splitTotal ? r.value / splitTotal : 0;
              return (
                <li key={r.name} className="py-3">
                  <div className="flex justify-between text-2xl sm:text-3xl font-bold">
                    <span>{r.url ? <a href={r.url} onClick={stop} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{r.name}</a> : r.name}</span>
                    <span className="tnum">{fmt(r.value)}</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-black/10"><div className="h-2 rounded-full bg-candy-ink" style={{ width: `${Math.max(2, share * 100)}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </Frame>
      );
    }
    case 'graveyard':
      return (
        <Frame title="Quiet repo graveyard">
          <Line>Started this year, no push in 90+ days. Rest easy.</Line>
          <ul className="s-anim divide-y divide-black/10 border-y border-black/10 max-w-2xl text-xl sm:text-2xl">
            {s.repos.map((r) => <li key={r.name} className="py-2"><a href={r.url} onClick={stop} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{r.name}</a> <span className="font-mono text-base text-candy-ink/50">quiet {r.value}d</span></li>)}
          </ul>
        </Frame>
      );
    case 'writing':
      return (
        <Frame title="Writing and solving">
          {s.posts > 0 && <Line><Num title="Posts" items={s.topPost ? [{ text: `Top: ${s.topPost.title}`, url: s.topPost.url }] : []}>{fmt(s.posts)}</Num> posts published.</Line>}
          {s.topPost && <Small>Top post: “{s.topPost.title}”</Small>}
          {s.solves > 0 && <Line>{fmt(s.solves)} problems solved.</Line>}
          {s.comments > 0 && <Small>Plus {fmt(s.comments)} comments.</Small>}
        </Frame>
      );
    case 'achievements':
      return (
        <Frame title="What you achieved">
          <ul className="s-anim divide-y divide-black/10 border-y border-black/10 max-w-3xl overflow-auto max-h-[58vh] text-xl sm:text-2xl">
            {s.items.map((a) => (
              <li key={a.id} className="py-2">
                <Num title={a.title} items={a.evidence} className="font-bold no-underline text-left">{a.title}</Num>
                <span className="text-candy-ink/70"> {a.detail}</span>
              </li>
            ))}
          </ul>
        </Frame>
      );
    case 'archetype':
      return (
        <Frame title="Your archetype">
          <Big>{s.archetype.name}</Big>
          <Line>Because {s.archetype.why}.</Line>
        </Frame>
      );
    case 'score':
      return (
        <Frame title="Public output score">
          {s.score.kind === 'score' ? (
            <>
              <Big><Num title="Public output score" items={s.score.parts.map((p) => ({ text: `${p.name}: ${p.points} × ${p.formula} = ${(p.points * p.value).toFixed(1)} (${p.inputs})` }))}>{s.score.score}</Num> {s.score.grade}</Big>
              <Line>{s.score.gradeText}</Line>
            </>
          ) : (
            <Line>Not enough public data for a score ({s.score.activeDays} active days; it needs 10).</Line>
          )}
          <Small>Private and offline work is invisible here, and activity is not the same as value.</Small>
        </Frame>
      );
    case 'sentence':
      return <Sentence s={s} />;
    case 'twin':
      return <Twin s={s} ctx={ctx} />;
    case 'appCard': {
      const src = `/api/og/app/${s.source}/${encodeURIComponent(s.handle)}`;
      return (
        <Frame title="Your card">
          {s.empty && <Line>No public activity here in 2026 yet. A quiet year in public is still a year.</Line>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Share card for ${s.handle}`} width={1200} height={630} className="s-anim w-full max-w-2xl rounded-2xl border border-black/10" />
          <div className="s-anim flex gap-3 flex-wrap" data-noswipe>
            <Button className="rounded-full px-6 py-3 font-bold" nativeButton={false} render={<a href={src} download />}>Download card</Button>
            <Button variant="outline" className="rounded-full px-6 py-3 font-bold border-black/25 bg-transparent text-candy-ink hover:bg-black/5 hover:text-candy-ink" nativeButton={false} render={<Link href="/" />}>Make a full Wrapped</Button>
          </div>
        </Frame>
      );
    }
    case 'share':
      return (
        <Frame title="That's a wrap">
          <Line>See the maths, your achievements and sharing options.</Line>
          <div className="s-anim flex flex-wrap gap-3" data-noswipe>
            {ctx.wrapId && <Button className="rounded-full px-6 py-3 font-bold" nativeButton={false} render={<Link href={`/w/${ctx.wrapId}/summary`} />}>Open summary</Button>}
            {ctx.owner && !ctx.claimed && ctx.wrapId && <Button variant="outline" className="rounded-full px-6 py-3 font-bold border-black/25 bg-transparent text-candy-ink hover:bg-black/5 hover:text-candy-ink" nativeButton={false} render={<Link href={`/claim/${ctx.wrapId}`} />}>Claim to share</Button>}
          </div>
          {ctx.owner && !ctx.claimed && <Small>Unclaimed Wrapped are private to this browser and deleted after 24 hours.</Small>}
        </Frame>
      );
  }
}


