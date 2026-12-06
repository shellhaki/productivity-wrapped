'use client';

import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WrapResult } from '@/lib/build';
import { SHARE_PALETTES, SHARE_STYLES, shareCardSrc, sharePalette, stepStyleIndex, type SharePaletteId } from '@/lib/shareStyles';
import { ShareCardArt } from './ShareCardArt';
import { Button } from './ui/button';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

/**
 * Swipeable share-card studio. The preview renders instantly from the loaded
 * wrap result (no network); `/api/og` is only fetched when warming the cache
 * or downloading the PNG for Share / Save.
 */
export function ShareCardPicker({ wrapId, result }: { wrapId: string; result: WrapResult }) {
  const [styleIdx, setStyleIdx] = useState(0);
  const [paletteId, setPaletteId] = useState<SharePaletteId>('bubblegum');
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [err, setErr] = useState('');
  const swipe = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  const style = SHARE_STYLES[styleIdx];
  const palette = sharePalette(paletteId);
  const src = shareCardSrc(wrapId, style.id, paletteId);

  const reselect = (next: Partial<{ style: number; palette: SharePaletteId }>) => {
    if (next.style !== undefined) setStyleIdx(next.style);
    if (next.palette !== undefined) setPaletteId(next.palette);
    setErr('');
  };
  const prev = () => reselect({ style: stepStyleIndex(styleIdx, -1) });
  const next = () => reselect({ style: stepStyleIndex(styleIdx, 1) });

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
      reselect({ style: stepStyleIndex(styleIdx, dx < 0 ? 1 : -1) });
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
    };
  }, [styleIdx]);

  // Instant HTML preview scales a fixed 1200×630 card into the container.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / 1200);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Warm the server-rendered PNG in the background so Share / Save is fast.
  useEffect(() => {
    const c = new AbortController();
    const t = setTimeout(() => { fetch(src, { signal: c.signal }).catch(() => {}); }, 400);
    return () => { clearTimeout(t); c.abort(); };
  }, [src]);

  const file = async () => {
    setErr('');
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
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'download failed');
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
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('card failed')) setErr(e.message);
      /* user dismissal stays silent */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <p className="font-mono text-sm tracking-widest text-muted-foreground">SWIPE FOR STYLES</p>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" className="rounded-full" aria-label="Previous style" onClick={prev}>
            <ArrowLeft size={16} aria-hidden="true" />
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" aria-label="Next style" onClick={next}>
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        ref={swipe}
        className="touch-pan-y select-none rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        tabIndex={0}
        role="group"
        aria-label={`Share card preview, ${style.label} style. Use left and right arrow keys to switch styles.`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
        }}
      >
        <div ref={box} className="relative overflow-hidden rounded-2xl border border-white/10 aspect-[1200/630]">
          {scale > 0 && (
            <div style={{ width: 1200, height: 630, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
              <ShareCardArt result={result} style={style.id} palette={palette} tall={false} />
            </div>
          )}
        </div>
        <p className="mt-2 font-mono text-xs tracking-widest text-muted-foreground">INSTANT PREVIEW · {style.blurb.toUpperCase()}</p>
      </div>

      <div className="flex items-center justify-between">
        <ToggleGroup value={[String(styleIdx)]} onValueChange={(v: string[]) => { if (v.length) reselect({ style: Number(v[v.length - 1]) }); }} aria-label="Card style" className="gap-1.5">
          {SHARE_STYLES.map((s, i) => (
            <ToggleGroupItem key={s.id} value={String(i)} aria-label={`${s.label} style`} className={`h-2 rounded-full p-0 transition-all ${i === styleIdx ? 'w-8 bg-foreground' : 'w-2 bg-white/25 hover:bg-white/50'}`} />
          ))}
        </ToggleGroup>
        <p className="font-mono text-sm tracking-widest" aria-live="polite">{style.label.toUpperCase()}</p>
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
      {err && <p className="text-destructive text-sm">Couldn&apos;t fetch {err}. Check your connection and try again.</p>}
    </div>
  );
}
