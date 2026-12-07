'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { teaserSlides } from '@/lib/teaser';
import { EvidenceProvider } from './Evidence';
import { SlideView } from './Slides';
import { CANDY_FIELDS } from './StoryPlayer';
import { Button } from './ui/button';

const SLIDES = teaserSlides();

/** Homepage story teaser: the real slide renderer in a phone frame, auto-advancing. */
export function StoryTeaser() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const prev = () => setI((v) => (v + SLIDES.length - 1) % SLIDES.length);
  const next = () => setI((v) => (v + 1) % SLIDES.length);

  useEffect(() => {
    if (reduce || paused) return;
    const t = setInterval(() => setI((v) => (v + 1) % SLIDES.length), 4000);
    return () => clearInterval(t);
  }, [reduce, paused]);

  const s = SLIDES[i];
  const field = CANDY_FIELDS[i % CANDY_FIELDS.length];

  return (
    <section aria-labelledby="teaser-h" className="relative w-full max-w-5xl mx-auto flex flex-col items-center gap-6">
      <h2 id="teaser-h" className="font-display font-black uppercase tracking-tight leading-[0.95] text-4xl sm:text-6xl text-center">
        Tap through your year
      </h2>
      <p className="text-lg text-muted-foreground text-center max-w-xl">
        One flat candy field per beat. Every number opens its evidence.
      </p>
      <div className="flex items-center justify-center gap-4 sm:gap-6 w-full">
        <Button
          variant="outline" size="icon" aria-label="Previous teaser slide" onClick={prev}
          className="rounded-full shrink-0 hidden sm:inline-flex"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </Button>
        <div
          className="relative w-full max-w-[340px] aspect-[9/16] overflow-hidden rounded-[2rem] sm:max-w-[400px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          style={{ background: field, color: '#0a0a0a' }}
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={`Story teaser, slide ${i + 1} of ${SLIDES.length}. Use left and right arrow keys to switch slides.`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
          }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div className="absolute top-0 inset-x-0 z-20 flex gap-1.5 p-4" aria-hidden="true">
            {SLIDES.map((sl, n) => (
              <div key={n} className="h-1.5 flex-1 rounded-full bg-black/15 overflow-hidden">
                <div className="h-full rounded-full bg-[#0a0a0a]" style={{ width: n <= i ? '100%' : '0%' }} />
              </div>
            ))}
          </div>
          <EvidenceProvider>
            <section key={i} className="absolute inset-0" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`}>
              <SlideView s={s} ctx={{ field }} />
            </section>
          </EvidenceProvider>
        </div>
        <Button
          variant="outline" size="icon" aria-label="Next teaser slide" onClick={next}
          className="rounded-full shrink-0 hidden sm:inline-flex"
        >
          <ArrowRight size={20} aria-hidden="true" />
        </Button>
      </div>
      <div className="flex sm:hidden gap-3">
        <Button variant="outline" size="icon" aria-label="Previous teaser slide" onClick={prev} className="rounded-full">
          <ArrowLeft size={20} aria-hidden="true" />
        </Button>
        <Button variant="outline" size="icon" aria-label="Next teaser slide" onClick={next} className="rounded-full">
          <ArrowRight size={20} aria-hidden="true" />
        </Button>
      </div>
      <p className="font-mono text-xs tracking-widest text-muted-foreground">SYNTHETIC DEMO · YOUR NUMBERS REPLACE THESE</p>
      <Button className="rounded-full font-bold" nativeButton={false} render={<Link href="#alias" />}>Make your own</Button>
    </section>
  );
}
