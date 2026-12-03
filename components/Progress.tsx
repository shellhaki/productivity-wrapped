'use client';

import { SOURCE_LABELS } from '@/lib/story';
import type { SourceId } from '@/lib/types';
import type { WrapView } from './useWrap';

const TEXT: Record<string, string> = { pending: 'Fetching…', ok: 'Done', not_found: 'Not found', rate_limited: 'Rate limited', unavailable: 'Not answering', disabled: 'Switched off' };

export function Progress({ view }: { view: WrapView }) {
  return (
    <main className="flex-1 flex flex-col justify-center px-6 sm:px-16 py-16 gap-8 max-w-3xl">
      <p className="text-accent tracking-[0.3em] text-sm font-semibold">BUILDING YOUR WRAPPED</p>
      <h1 className="text-4xl sm:text-6xl font-black">Reading a year of public activity…</h1>
      <ul className="space-y-3 text-xl" aria-live="polite">
        {(Object.keys(view.progress) as SourceId[]).map((s) => {
          const st = view.progress[s]!;
          return (
            <li key={s} className="flex flex-col">
              <span>
                <span className="font-bold">{SOURCE_LABELS[s]}</span> <span className="text-white/50">@{view.handles[s]}</span> —{' '}
                <span className={st === 'ok' ? 'text-accent' : st === 'pending' ? 'text-white/60 animate-pulse' : 'text-[#FF6B9A]'}>{TEXT[st] ?? st}</span>
              </span>
              {st !== 'ok' && st !== 'pending' && view.messages[s] && <span className="text-white/60 text-base">{view.messages[s]}</span>}
            </li>
          );
        })}
      </ul>
      <p className="text-white/50">Each source loads on its own, so one slow site never holds up the rest.</p>
    </main>
  );
}
