'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { MONTHS, WEEKDAYS } from '@/lib/metrics';
import type { Slide } from '@/lib/story';
import { api, fmt } from './api';
import { Num } from './Evidence';
import { Heatmap } from './Heatmap';

type Ctx = { wrapId?: string; owner?: boolean; claimed?: boolean; isPublic?: boolean };

function Frame({ accent, kicker, children }: { accent: string; kicker: string; children: ReactNode }) {
  return (
    <div className="h-full w-full flex flex-col justify-center px-7 sm:px-16 py-20 gap-6" style={{ ['--a' as string]: accent }}>
      <p className="tracking-[0.3em] text-sm font-semibold" style={{ color: accent }}>{kicker}</p>
      {children}
    </div>
  );
}
const Big = ({ children }: { children: ReactNode }) => <div className="text-[18vw] sm:text-[9rem] leading-[0.9] font-black tracking-tight">{children}</div>;
const Line = ({ children }: { children: ReactNode }) => <p className="text-2xl sm:text-4xl font-semibold leading-tight max-w-3xl">{children}</p>;
const Small = ({ children }: { children: ReactNode }) => <p className="text-white/60 text-base sm:text-lg max-w-2xl">{children}</p>;
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function Guess({ s }: { s: Extract<Slide, { kind: 'guess' }> }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <Frame accent={s.accent} kicker="QUICK GUESS">
      <Line>Which month was your busiest?</Line>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-w-2xl" onClick={stop} onPointerDown={stop} onPointerUp={stop}>
        {MONTHS.map((m, i) => {
          const state = pick === null ? '' : i === s.answer ? 'bg-[var(--a)] text-black' : i === pick ? 'bg-white/20 line-through' : 'opacity-40';
          return (
            <button key={m} disabled={pick !== null} onClick={() => setPick(i)} className={`rounded-2xl border border-white/20 py-3 text-lg font-semibold ${state}`}>
              {m.slice(0, 3)}
            </button>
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
    <Frame accent={s.accent} kicker="YOUR YEAR IN ONE SENTENCE">
      <p className="text-3xl sm:text-6xl font-bold leading-tight max-w-4xl">{n.text}</p>
      <label className="flex items-center gap-3 text-lg w-fit" onClick={stop} onPointerDown={stop} onPointerUp={stop}>
        <input type="checkbox" checked={roast} onChange={(e) => setRoast(e.target.checked)} className="size-6 accent-[var(--a)]" />
        Roast me (habits only)
      </label>
    </Frame>
  );
}

type TwinState = { status: string; message?: string; twin?: { handle: string; source: string | null; tier: string; reasons: string[]; wrapId: string | null } };

function Twin({ s, ctx }: { s: Extract<Slide, { kind: 'twin' }>; ctx: Ctx }) {
  const [t, setT] = useState<TwinState | null>(null);
  useEffect(() => {
    if (!ctx.wrapId) return;
    api<TwinState>(`/api/twin/${ctx.wrapId}`).then((r) => setT(r.ok ? r.data : { status: 'error', message: r.error.message }));
  }, [ctx.wrapId]);
  return (
    <Frame accent={s.accent} kicker="PRODUCTIVITY TWIN">
      {!t && <Line>Looking for your twin…</Line>}
      {t?.status === 'match' && t.twin && (
        <>
          <Big>{t.twin.handle}</Big>
          <Line>{t.twin.tier === 'strong' ? 'Strong match.' : 'Good match.'}</Line>
          <ul className="text-xl sm:text-2xl space-y-1">{t.twin.reasons.map((r) => <li key={r}>• {r}</li>)}</ul>
        </>
      )}
      {t?.status === 'none' && <Line>{t.message}</Line>}
      {t?.status === 'not_joined' && (
        <>
          <Line>Find someone who works like you. The pool is opt-in and only matches people who joined.</Line>
          {ctx.owner && <Link href={`/claim/${ctx.wrapId}`} onClick={stop} className="w-fit rounded-full px-6 py-3 font-bold text-black" style={{ background: s.accent }}>Join the twin pool</Link>}
        </>
      )}
      {t?.status === 'not_eligible' && <Line>The twin pool needs at least 20 active days.</Line>}
      {t?.status === 'error' && <Line>{t.message}</Line>}
    </Frame>
  );
}

export function SlideView({ s, ctx }: { s: Slide; ctx: Ctx }) {
  switch (s.kind) {
    case 'intro':
      return (
        <Frame accent={s.accent} kicker="PRODUCTIVITY WRAPPED 2026">
          <Big>{s.name}</Big>
          <Line>Your year in public, from {s.sources.join(', ')}.</Line>
          <Small>Tap the right side to go on, the left to go back. Tap any underlined number to see where it comes from.</Small>
        </Frame>
      );
    case 'guess':
      return <Guess s={s} />;
    case 'total':
      return (
        <Frame accent={s.accent} kicker="TOTAL PUBLIC ACTIVITY">
          <Big><Num title="Total public activity" items={s.bySource.map((b) => ({ text: `${b.label}: ${fmt(b.count)}` }))}>{fmt(s.total)}</Num></Big>
          <Line>{s.partial ? 'At least that many ' : ''}public moves over <Num title="Active days" items={[{ text: `${s.activeDays} days with at least one public action` }]}>{fmt(s.activeDays)}</Num> active days.</Line>
          <Small>{s.bySource.map((b) => `${b.label} ${fmt(b.count)}`).join(' · ')}</Small>
        </Frame>
      );
    case 'heatmap':
      return (
        <Frame accent={s.accent} kicker="EVERY DAY OF YOUR YEAR">
          <Heatmap daily={s.daily} from={s.from} to={s.to} accent={s.accent} />
          <Small>Each square is a day, darkest when quiet.</Small>
        </Frame>
      );
    case 'bestMonth':
      return (
        <Frame accent={s.accent} kicker="YOUR BEST MONTH">
          <Big>{MONTHS[s.month]}</Big>
          <Line><Num title={`${MONTHS[s.month]} total`} items={[{ text: `${fmt(s.count)} of your year's activity, ${Math.round(s.share * 100)}%` }]}>{fmt(s.count)}</Num> moves, {Math.round(s.share * 100)}% of your year.</Line>
        </Frame>
      );
    case 'weekday': {
      const max = Math.max(...s.weekday, 1);
      const top = s.weekday.indexOf(max);
      return (
        <Frame accent={s.accent} kicker="WEEKLY RHYTHM">
          <Line>{WEEKDAYS[top]} is your day.</Line>
          <div className="flex items-end gap-2 h-56 max-w-xl" aria-label="Activity by weekday">
            {s.weekday.map((v, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full rounded-t-lg" style={{ height: `${Math.max(4, (v / max) * 200)}px`, background: i === top ? s.accent : 'rgba(255,255,255,0.2)' }} title={`${WEEKDAYS[i]}: ${v}`} />
                <span className="text-sm text-white/60">{WEEKDAYS[i].slice(0, 1)}</span>
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    case 'lateNight':
      return (
        <Frame accent={s.accent} kicker="LATE-NIGHT MOMENT">
          <Big><Num title="Latest after-midnight moment" items={[{ text: `${s.date} at ${s.time}`, url: s.url }]}>{s.time}</Num></Big>
          <Line>On {new Date(`${s.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}, you were still at it. {s.count > 1 ? `${fmt(s.count)} things happened between midnight and 5am.` : ''}</Line>
        </Frame>
      );
    case 'topProject':
      return (
        <Frame accent={s.accent} kicker="TOP PROJECT">
          <p className="text-5xl sm:text-8xl font-black break-all leading-none">{s.repo.name}</p>
          <Line><Num title={s.repo.name} items={[{ text: s.repo.name, url: s.repo.url }]}>{fmt(s.repo.value)}</Num> commits this year.</Line>
        </Frame>
      );
    case 'languages':
      return (
        <Frame accent={s.accent} kicker="LANGUAGES">
          <ul className="space-y-3 max-w-2xl">
            {s.languages.map((l) => (
              <li key={l.name}>
                <div className="flex justify-between text-2xl sm:text-3xl font-bold"><span>{l.name}{s.proven && l.isNew ? <span className="ml-3 text-base align-middle rounded-full px-2 py-0.5 text-black" style={{ background: s.accent }}>new since 2025</span> : null}</span><span>{Math.round(l.share * 100)}%</span></div>
                <div className="h-2 rounded-full bg-white/10"><div className="h-2 rounded-full" style={{ width: `${Math.max(2, l.share * 100)}%`, background: s.accent }} /></div>
              </li>
            ))}
          </ul>
        </Frame>
      );
    case 'graveyard':
      return (
        <Frame accent={s.accent} kicker="QUIET REPO GRAVEYARD">
          <Line>Started this year, no push in 90+ days. Rest easy.</Line>
          <ul className="text-xl sm:text-2xl space-y-2">
            {s.repos.map((r) => <li key={r.name}>🪦 <a href={r.url} onClick={stop} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{r.name}</a> <span className="text-white/50">quiet {r.value} days</span></li>)}
          </ul>
        </Frame>
      );
    case 'writing':
      return (
        <Frame accent={s.accent} kicker="WRITING AND SOLVING">
          {s.posts > 0 && <Line><Num title="Posts" items={s.topPost ? [{ text: `Top: ${s.topPost.title}`, url: s.topPost.url }] : []}>{fmt(s.posts)}</Num> posts published.</Line>}
          {s.topPost && <Small>Top post: “{s.topPost.title}”</Small>}
          {s.solves > 0 && <Line>{fmt(s.solves)} problems solved.</Line>}
          {s.comments > 0 && <Small>Plus {fmt(s.comments)} comments.</Small>}
        </Frame>
      );
    case 'achievements':
      return (
        <Frame accent={s.accent} kicker="WHAT YOU ACHIEVED">
          <ul className="space-y-3 max-w-3xl overflow-auto max-h-[60vh]">
            {s.items.map((a) => (
              <li key={a.id} className="text-xl sm:text-2xl">
                <Num title={a.title} items={a.evidence} className="font-bold no-underline text-left">{a.title}</Num>
                <span className="text-white/70"> {a.detail}</span>
              </li>
            ))}
          </ul>
        </Frame>
      );
    case 'archetype':
      return (
        <Frame accent={s.accent} kicker="YOUR ARCHETYPE">
          <Big>{s.archetype.name}</Big>
          <Line>Because {s.archetype.why}.</Line>
        </Frame>
      );
    case 'score':
      return (
        <Frame accent={s.accent} kicker="PUBLIC OUTPUT SCORE">
          {s.score.kind === 'score' ? (
            <>
              <Big><Num title="Public output score" items={s.score.parts.map((p) => ({ text: `${p.name}: ${p.points} × ${p.formula} = ${(p.points * p.value).toFixed(1)} (${p.inputs})` }))}>{s.score.score}</Num> <span style={{ color: s.accent }}>{s.score.grade}</span></Big>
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
        <Frame accent={s.accent} kicker="YOUR CARD">
          {s.empty && <Line>No public activity here in 2026 yet. A quiet year in public is still a year.</Line>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Share card for ${s.handle}`} width={1200} height={630} className="w-full max-w-2xl rounded-2xl border border-white/10" />
          <div className="flex gap-3 flex-wrap" onClick={stop} onPointerDown={stop} onPointerUp={stop}>
            <a href={src} download className="rounded-full px-6 py-3 font-bold text-black" style={{ background: s.accent }}>Download card</a>
            <Link href="/" className="rounded-full px-6 py-3 font-bold border border-white/30">Make a full Wrapped</Link>
          </div>
        </Frame>
      );
    }
    case 'share':
      return (
        <Frame accent={s.accent} kicker="THAT'S A WRAP">
          <Line>See the maths, your achievements and sharing options.</Line>
          <div className="flex flex-wrap gap-3" onClick={stop} onPointerDown={stop} onPointerUp={stop}>
            {ctx.wrapId && <Link href={`/w/${ctx.wrapId}/summary`} className="rounded-full px-6 py-3 font-bold text-black" style={{ background: s.accent }}>Open summary</Link>}
            {ctx.owner && !ctx.claimed && ctx.wrapId && <Link href={`/claim/${ctx.wrapId}`} className="rounded-full px-6 py-3 font-bold border border-white/30">Claim to share</Link>}
          </div>
          {ctx.owner && !ctx.claimed && <Small>Unclaimed Wrapped are private to this browser and deleted after 24 hours.</Small>}
        </Frame>
      );
  }
}
