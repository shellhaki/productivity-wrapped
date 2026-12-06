'use client';

import { motion, useReducedMotion } from 'motion/react';
import { SOURCE_LABELS } from '@/lib/story';
import type { SourceId } from '@/lib/types';
import type { WrapView } from './useWrap';

const QUIPS = [
  'Calculating your coffee-to-code ratio…',
  'Warming up the contribution grid…',
  'Teaching pixels to count…',
  'Polishing your green squares…',
];

const CELLS = 30;
const COLS = 6;

/** Fetching screen: a living grid, a real percentage, and the next source up. */
export function Progress({ view }: { view: WrapView }) {
  const reduce = useReducedMotion();
  const sources = Object.keys(view.progress) as SourceId[];
  const settled = sources.filter((s) => view.progress[s] !== 'pending').length;
  const pct = sources.length ? Math.round((settled / sources.length) * 100) : 0;
  const handle = Object.values(view.handles)[0] ?? 'you';
  const next = sources.find((s) => view.progress[s] === 'pending');
  const failed = sources.filter((s) => { const st = view.progress[s]; return st !== 'pending' && st !== 'ok'; });
  const hot = settled % CELLS;

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 gap-8">
      <div role="img" aria-label={`Fetching your Wrapped, ${pct} percent complete`} className="grid grid-cols-6 gap-2.5">
        {Array.from({ length: CELLS }, (_, i) => {
          const lit = (i % COLS) + Math.floor(i / COLS);
          if (i === hot) {
            return (
              <motion.span
                key={i}
                className="size-11 rounded-lg bg-candy-yellow ring-4 ring-white"
                animate={reduce ? undefined : { scale: [1, 1.12, 1], rotate: [0, 8, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              />
            );
          }
          return (
            <motion.span
              key={i}
              className="size-11 rounded-lg bg-success"
              initial={{ opacity: 0.12 }}
              animate={reduce ? undefined : { opacity: [0.12, 0.9, 0.12] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: (lit % 11) * 0.18 }}
            />
          );
        })}
      </div>

      <div className="w-full max-w-md space-y-5 text-center">
        <p className="flex items-center justify-between font-mono text-sm">
          <span className="text-success">
            <motion.span
              className="mr-2 inline-block size-2 rounded-full bg-success"
              animate={reduce ? undefined : { opacity: [1, 0.25, 1] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
            FETCHING 2026 · {pct}%
          </span>
          <span className="text-muted-foreground">@{handle}</span>
        </p>
        <h1 className="font-display font-black uppercase leading-[0.95] tracking-tight text-4xl sm:text-6xl">
          {QUIPS[settled % QUIPS.length]}
        </h1>
        <p className="text-muted-foreground text-lg">
          {next ? `Next up: ${SOURCE_LABELS[next]}…` : 'Wrapping it up…'}
        </p>
      </div>

      {failed.length > 0 && (
        <ul className="w-full max-w-md space-y-2 text-left" aria-live="polite">
          {failed.map((s) => (
            <li key={s} className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{SOURCE_LABELS[s]}</span> couldn&apos;t load
              {view.messages[s] ? ` — ${view.messages[s].replace(/\.$/, '')}. The rest of your story still builds.` : '. The rest of your story still builds.'}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
