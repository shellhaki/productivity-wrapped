'use client';

import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SHARE_PALETTES, SHARE_STYLES, type SharePaletteId } from '@/lib/shareStyles';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

/** Swipeable share-card studio: 6 styles × 6 palettes, rendered server-side. */
export function ShareCardPicker({ wrapId }: { wrapId: string }) {
  const [styleIdx, setStyleIdx] = useState(0);
  const [paletteId, setPaletteId] = useState<SharePaletteId>('bubblegum');
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [dead, setDead] = useState(false);
  const [ready, setReady] = useState(false);
  const swipe = useRef<HTMLDivElement>(null);

  const style = SHARE_STYLES[styleIdx];
  const src = `/api/og/${wrapId}?style=${style.id}&palette=${paletteId}&format=wide`;

  const reselect = (next: Partial<{ style: number; palette: SharePaletteId }>) => {
    if (next.style !== undefined) setStyleIdx(next.style);
    if (next.palette !== undefined) setPaletteId(next.palette);
    setAttempt(0);
    setDead(false);
    setReady(false);
  };

  const retrySoon = () => {
    if (attempt >= 2) {
      setDead(true);
      return;
    }
    setTimeout(() => setAttempt((a) => a + 1), 1500);
  };

  useEffect(() => {
    const el = swipe.current;
    if (!el) return;
    let x: number | null = null;
    const down = (e: PointerEvent) => { x = e.clientX; };
    const up = (e: PointerEvent) => {
      if (x === null) return;
      const dx = e.clientX - x;
      x = null;
      if (Math.abs(dx) < 40) return;
      reselect({ style: (styleIdx + (dx < 0 ? 1 : -1) + SHARE_STYLES.length) % SHARE_STYLES.length });
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
    };
  }, [styleIdx]);

  const file = async () => {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`card failed (${res.status})`);
    return new File([await res.blob()], 'productivity-wrapped-2026.png', { type: 'image/png' });
  };
  const save = async () => {
    setBusy(true);
    try {
      const f = await file();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f);
      a.download = `wrapped-2026-${style.id}-${paletteId}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    setBusy(true);
    try {
      const f = await file();
      if (navigator.share && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: 'My 2026 Productivity Wrapped' });
        setShared(true);
      } else {
        await save();
        setShared(true);
      }
    } catch {
      /* dismissed */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <p className="font-mono text-sm tracking-widest text-muted-foreground">SWIPE FOR STYLES</p>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" className="rounded-full" aria-label="Previous style" onClick={() => reselect({ style: (styleIdx + SHARE_STYLES.length - 1) % SHARE_STYLES.length })}>
            <ArrowLeft size={16} aria-hidden="true" />
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" aria-label="Next style" onClick={() => reselect({ style: (styleIdx + 1) % SHARE_STYLES.length })}>
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div ref={swipe} className="relative overflow-hidden rounded-2xl border border-white/10 touch-pan-y select-none">
        {!ready && !dead && <Skeleton className="absolute inset-0 h-auto w-full aspect-[1200/630] rounded-none" />}
        {dead ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-muted-foreground">The card wouldn&apos;t load. The database is briefly unreachable from here.</p>
            <Button variant="outline" className="rounded-full" onClick={() => { setDead(false); setAttempt((a) => a + 1); }}>Retry</Button>
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img key={`${src}::${attempt}`} src={src} alt={`${style.label} share card preview`} width={1200} height={630} className="w-full h-auto block" draggable={false} onError={retrySoon} onLoad={() => setReady(true)} style={ready ? undefined : { visibility: 'hidden', position: 'absolute' }} />
        )}
      </div>

      <div className="flex items-center justify-between">
        <ToggleGroup value={[String(styleIdx)]} onValueChange={(v: string[]) => { if (v.length) reselect({ style: Number(v[v.length - 1]) }); }} aria-label="Card style" className="gap-1.5">
          {SHARE_STYLES.map((s, i) => (
            <ToggleGroupItem key={s.id} value={String(i)} aria-label={`${s.label} style`} className={`h-2 rounded-full p-0 transition-all ${i === styleIdx ? 'w-8 bg-foreground' : 'w-2 bg-white/25 hover:bg-white/50'}`} />
          ))}
        </ToggleGroup>
        <p className="font-mono text-sm tracking-widest">{style.label.toUpperCase()}</p>
      </div>

      <ToggleGroup value={[paletteId]} onValueChange={(v: string[]) => { if (v.length) reselect({ palette: v[v.length - 1] as SharePaletteId }); }} aria-label="Card palette" className="gap-3">
        {SHARE_PALETTES.map((p) => (
          <ToggleGroupItem
            key={p.id}
            value={p.id}
            aria-label={`${p.label} palette`}
            title={p.label}
            className={`size-9 rounded-full border-2 p-0 transition-transform ${p.id === paletteId ? 'border-foreground scale-110' : 'border-white/20 hover:scale-105'}`}
            style={{ background: p.bg }}
          >
            {p.id === paletteId && <Check size={16} style={{ color: p.ink }} aria-hidden="true" />}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="flex flex-wrap gap-3">
        <Button onClick={share} disabled={busy} className="rounded-full font-bold bg-candy-yellow text-candy-ink hover:bg-candy-yellow/90">
          {shared ? 'Shared' : busy ? 'Working…' : 'Share'}
        </Button>
        <Button variant="outline" onClick={save} disabled={busy} className="rounded-full">
          Save image
        </Button>
      </div>
    </div>
  );
}

