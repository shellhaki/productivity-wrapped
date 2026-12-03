'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Slide } from '@/lib/story';
import { EvidenceProvider } from './Evidence';
import { SlideView } from './Slides';

type Props = { slides: Slide[]; wrapId?: string; owner?: boolean; claimed?: boolean; isPublic?: boolean; closeHref: string };

export function StoryPlayer({ slides, wrapId, owner, claimed, isPublic, closeHref }: Props) {
  // Only rendered after the client fetch, so window exists. `?s=3` opens slide 3 (1-based).
  const [i, setI] = useState(() => {
    const n = Number(new URLSearchParams(window.location.search).get('s'));
    return Number.isInteger(n) && n >= 1 ? Math.min(n, slides.length) - 1 : 0;
  });
  const [dir, setDir] = useState(1);
  const reduce = useReducedMotion();
  const start = useRef<{ x: number; y: number } | null>(null);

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

  const s = slides[i];
  return (
    <EvidenceProvider>
      <div
        className="fixed inset-0 overflow-hidden select-none touch-pan-y"
        style={{ background: `radial-gradient(120% 90% at 50% 0%, #0b1f5c 0%, #071233 35%, #000 80%)` }}
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const st = start.current;
          start.current = null;
          if (!st) return;
          const dx = e.clientX - st.x;
          const dy = e.clientY - st.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? 1 : -1);
          if (Math.abs(dx) < 10 && Math.abs(dy) < 10) go(e.clientX < window.innerWidth * 0.3 ? -1 : 1);
        }}
      >
        <div className="absolute top-0 inset-x-0 z-20 flex gap-1 p-3" aria-hidden>
          {slides.map((_, n) => (
            <div key={n} className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: n <= i ? '100%' : '0%', background: n === i ? s.accent : '#fff', transition: reduce ? 'none' : 'width 200ms' }} />
            </div>
          ))}
        </div>
        <div className="absolute top-6 right-4 z-20 flex items-center gap-4 text-sm text-white/70" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          <span aria-live="polite">{i + 1} / {slides.length}</span>
          <Link href={closeHref} className="rounded-full border border-white/30 px-3 py-1">Close</Link>
        </div>
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.section
            key={i}
            className="absolute inset-0"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -40 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: 'easeOut' }}
          >
            <SlideView s={s} ctx={{ wrapId, owner, claimed, isPublic }} />
          </motion.section>
        </AnimatePresence>
        <div className="sr-only">
          <button onClick={() => go(-1)}>Previous slide</button>
          <button onClick={() => go(1)}>Next slide</button>
        </div>
      </div>
    </EvidenceProvider>
  );
}
