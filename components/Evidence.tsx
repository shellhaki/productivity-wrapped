'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Evidence } from '@/lib/metrics';
import { Button } from './ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from './ui/sheet';

type Sheet = { title: string; items: Evidence[] } | null;
const Ctx = createContext<(s: Sheet) => void>(() => {});

export function EvidenceProvider({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<Sheet>(null);
  return (
    <Ctx.Provider value={setSheet}>
      {children}
      <Sheet open={sheet !== null} onOpenChange={(o) => { if (!o) setSheet(null); }}>
        <SheetContent side="bottom" className="mx-auto max-w-xl rounded-t-3xl" aria-label={sheet ? `Evidence: ${sheet.title}` : 'Evidence'}>
          {sheet && (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono text-sm font-normal tracking-widest text-muted-foreground">WHERE THIS COMES FROM</SheetTitle>
              </SheetHeader>
              <h3 className="text-2xl font-bold">{sheet.title}</h3>
              {sheet.items.length ? (
                <ul className="mt-4 space-y-2 max-h-[50vh] overflow-auto">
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
                <p className="mt-4 text-muted-foreground">Calculated from the public activity listed on your sources.</p>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </Ctx.Provider>
  );
}

/** A number you can tap to see its evidence. */
export function Num({ children, title, items, className = '' }: { children: ReactNode; title: string; items: Evidence[]; className?: string }) {
  const open = useContext(Ctx);
  return (
    <Button
      variant="link"
      className={`h-auto p-0 underline decoration-dotted decoration-2 underline-offset-8 text-inherit [font-size:inherit] [font-weight:inherit] [line-height:inherit] ${className}`}
      onClick={(e) => { e.stopPropagation(); open({ title, items }); }}
      aria-label={`${typeof children === 'string' || typeof children === 'number' ? children : title}: show evidence`}
    >
      {children}
    </Button>
  );
}
