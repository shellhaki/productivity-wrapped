'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from './ui/button';

/** Stitches every slide's wide share card into one tall PNG, entirely in the browser. */
export function FilmstripButton({ wrapId, count }: { wrapId: string; count: number }) {
  const [state, setState] = useState<'idle' | 'working' | 'error'>('idle');
  const [done, setDone] = useState(0);
  const [why, setWhy] = useState('');

  const run = async () => {
    if (state === 'working') return;
    setState('working');
    setWhy('');
    setDone(0);
    try {
      const W = 1200;
      const H = 630;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H * count;
      const g = canvas.getContext('2d');
      if (!g) throw new Error('no canvas');
      g.fillStyle = '#04070d';
      g.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < count; i++) {
        let bmp: ImageBitmap | null = null;
        let last = '';
        for (let a = 0; a < 3 && !bmp; a++) {
          try {
            const res = await fetch(`/api/og/${wrapId}?slide=${i}&format=wide`);
            if (!res.ok) throw new Error(`slide ${i + 1} failed (${res.status})`);
            bmp = await createImageBitmap(await res.blob());
          } catch (e) {
            last = e instanceof Error ? e.message : 'fetch failed';
            if (a < 2) await new Promise((r) => setTimeout(r, 1200));
          }
        }
        if (!bmp) throw new Error(last || `slide ${i + 1} failed`);
        g.drawImage(bmp, 0, i * H, W, H);
        bmp.close();
        setDone(i + 1);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('encode failed');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'productivity-wrapped-2026.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      setState('idle');
    } catch (e) {
      setWhy(e instanceof Error ? e.message : 'fetch failed');
      setState('error');
    }
  };

  return (
    <div className="flex items-center gap-3">
      <Button onClick={run} disabled={state === 'working'} className="rounded-full font-bold">
        {state === 'working' ? `Stitching ${done}/${count}…` : <>Download filmstrip <Download size={16} aria-hidden="true" /></>}
      </Button>
      {state === 'error' && <p className="text-destructive text-sm">Couldn&apos;t fetch {why}. Check your connection and try again.</p>}
    </div>
  );
}
