'use client';

import gsap from 'gsap';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Slide } from '@/lib/story';
import { Button } from './ui/button';
import { EvidenceProvider } from './Evidence';
import { SlideView } from './Slides';

/** Each story beat owns one flat candy field (Spotify mirror: full-bleed color, ink type). */
export const CANDY_FIELDS = ['#ffd249', '#ffffff', '#ffc4ef', '#a4f6f8', '#f9a21f'] as const;

type Props = { slides: Slide[]; wrapId?: string; owner?: boolean; claimed?: boolean; isPublic?: boolean; closeHref: string };

export function StoryPlayer({ slides, wrapId, owner, claimed, isPublic, closeHref }: Props) {
  const [i, setI] = useState(() => {
    const n = Number(new URLSearchParams(window.location.search).get('s'));
    return Number.isInteger(n) && n >= 1 ? Math.min(n, slides.length) - 1 : 0;
  });
  const [dir, setDir] = useState(1);
  const reduce = useReducedMotion();
  const stage = useRef<HTMLElement | null>(null);
  const swipeBox = useRef<HTMLDivElement | null>(null);
  const dirRef = useRef(dir);
  useEffect(() => {
    dirRef.current = dir;
  }, [dir]);

  const go = useCallback(
    (d: number) => {
      setDir(d);
      setI((n) => Math.min(slides.length - 1, Math.max(0, n + d)));
    },
    [slides.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // One authored GSAP move per slide: the new beat sweeps in and its blocks pop.
  useEffect(() => {
    const el = stage.current;
    if (!el || reduce) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(el, { x: dirRef.current * 72, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'expo.out' });
      gsap.fromTo(
        el.querySelectorAll('.s-anim'),
        { y: 28, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, ease: 'expo.out', stagger: 0.07, delay: 0.08, overwrite: true },
      );
    });
    return () => ctx.revert();
  }, [i, reduce, slides.length]);

  // Native swipe listeners so the JSX stays free of plain-element handlers;
  // anything interactive or marked data-noswipe never advances the story.
  useEffect(() => {
    const el = swipeBox.current;
    if (!el) return;
    let st: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { st = { x: e.clientX, y: e.clientY }; };
    const up = (e: PointerEvent) => {
      const s0 = st;
      st = null;
      if (!s0) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('a,button,input,label,[data-noswipe]')) return;
      const dx = e.clientX - s0.x;
      const dy = e.clientY - s0.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        const d = dx < 0 ? 1 : -1;
        dirRef.current = d;
        setI((n) => Math.min(slides.length - 1, Math.max(0, n + d)));
      } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        const d = e.clientX < window.innerWidth * 0.3 ? -1 : 1;
        dirRef.current = d;
        setI((n) => Math.min(slides.length - 1, Math.max(0, n + d)));
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
    };
  }, [slides.length]);

  const s = slides[i];
  const field = CANDY_FIELDS[i % CANDY_FIELDS.length];
  const arrow = 'hidden lg:inline-flex rounded-full border-white/25 text-white hover:bg-white/10 hover:text-white';
  return (
    <EvidenceProvider>
      <div className="fixed inset-0 overflow-hidden select-none touch-pan-y bg-ink flex items-center justify-center gap-6">
        <Button variant="outline" size="icon" aria-label="Previous slide" onClick={() => go(-1)} disabled={i === 0} className={arrow}>
          <ArrowLeft size={20} aria-hidden="true" />
        </Button>
        <div
          ref={swipeBox}
          className="relative h-full w-full sm:h-[min(880px,94vh)] sm:w-auto sm:aspect-[9/16] sm:rounded-[2rem] overflow-hidden"
          style={{ background: field, color: '#0a0a0a' }}
        >
          <div className="absolute top-0 inset-x-0 z-20 flex gap-1.5 p-4" aria-hidden="true">
            {slides.map((sl, n) => (
              <div key={n} className="h-1.5 flex-1 rounded-full bg-black/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0a0a0a]"
                  style={{ width: n <= i ? '100%' : '0%', transition: reduce ? 'none' : 'width 200ms ease-out' }}
                />
              </div>
            ))}
          </div>
          <div className="absolute top-7 right-4 z-20 flex items-center gap-3" data-noswipe>
            <span aria-live="polite" className="tnum font-mono text-sm">{i + 1} / {slides.length}</span>
            <Button variant="outline" size="sm" nativeButton={false} className="rounded-full border-black/25 bg-transparent text-[#0a0a0a] hover:bg-black/5" render={<Link href={closeHref} />}>
              Close
            </Button>
          </div>
          <section
            key={i}
            ref={stage as React.RefObject<HTMLElement>}
            className="absolute inset-0"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
          >
            <SlideView s={s} ctx={{ wrapId, owner, claimed, isPublic, field }} />
          </section>
          <div className="sr-only">
            <Button variant="link" onClick={() => go(-1)}>Previous slide</Button>
            <Button variant="link" onClick={() => go(1)}>Next slide</Button>
          </div>
        </div>
        <Button variant="outline" size="icon" aria-label="Next slide" onClick={() => go(1)} disabled={i === slides.length - 1} className={arrow}>
          <ArrowRight size={20} aria-hidden="true" />
        </Button>
      </div>
    </EvidenceProvider>
  );
}
