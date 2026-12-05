'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from './ui/button';

/** Stitches every slide's wide share card into one tall PNG, entirely in the browser. */
export function FilmstripButton({ wrapId, count }: { wrapId: string; count: number }) {
  const [state, setState] = useState<'idle' | 'working' | 'error'>('idle');
  const [done, setDone] = useState(0);

  const run = async () => {
    if (state === 'working') return;
    setState('working');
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
        const res = await fetch(`/api/og/${wrapId}?slide=${i}&format=wide`);
        if (!res.ok) throw new Error(`slide ${i + 1} failed (${res.status})`);
        const bmp = await createImageBitmap(await res.blob());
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
    } catch {
      setState('error');
    }
  };

  return (
    <div className="flex items-center gap-3">
      <Button onClick={run} disabled={state === 'working'} className="rounded-full font-bold">
        {state === 'working' ? `Stitching ${done}/${count}…` : <>Download filmstrip <Download size={16} aria-hidden="true" /></>}
      </Button>
      {state === 'error' && <p className="text-destructive text-sm">A slide image failed to load. Try again once the story loads.</p>}
    </div>
  );
}
