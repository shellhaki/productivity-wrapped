'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Evidence } from '@/lib/metrics';

type Sheet = { title: string; items: Evidence[] } | null;
const Ctx = createContext<(s: Sheet) => void>(() => {});

export function EvidenceProvider({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<Sheet>(null);
  return (
    <Ctx.Provider value={setSheet}>
      {children}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={(e) => { e.stopPropagation(); setSheet(null); }} role="dialog" aria-modal="true" aria-label={`Evidence: ${sheet.title}`}>
          <div className="w-full max-w-xl mx-auto bg-deep border-t border-mist/30 rounded-t-3xl p-6 pb-10" onClick={(e) => e.stopPropagation()}>
            <p className="text-mist text-sm tracking-widest mb-2">WHERE THIS COMES FROM</p>
            <h3 className="text-2xl font-bold mb-4">{sheet.title}</h3>
            {sheet.items.length ? (
              <ul className="space-y-2 max-h-[50vh] overflow-auto">
                {sheet.items.map((it, i) => (
                  <li key={i}>
                    {it.url ? (
                      <a href={it.url} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4 break-words">{it.text}</a>
                    ) : (
                      <span className="break-words">{it.text}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-white/70">Calculated from the public activity listed on your sources.</p>
            )}
            <button className="mt-6 rounded-full border border-mist/40 px-5 py-2" onClick={() => setSheet(null)} autoFocus>Close</button>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

/** A number you can tap to see its evidence. */
export function Num({ children, title, items, className = '' }: { children: ReactNode; title: string; items: Evidence[]; className?: string }) {
  const open = useContext(Ctx);
  return (
    <button
      type="button"
      className={`underline decoration-dotted decoration-2 underline-offset-8 ${className}`}
      onClick={(e) => { e.stopPropagation(); open({ title, items }); }}
      aria-label={`${typeof children === 'string' || typeof children === 'number' ? children : title}: show evidence`}
    >
      {children}
    </button>
  );
}
