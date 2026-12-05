'use client';

import { useState } from 'react';
import { PenLine } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';

/**
 * Publishes the wrap as a DEV article draft. The API key lives only in this
 * component's state and is sent straight to dev.to from the browser — never
 * to our servers, never stored.
 */
export function DevPublisher({ title, markdown }: { title: string; markdown: string }) {
  const [key, setKey] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const [url, setUrl] = useState('');

  const publish = async () => {
    if (!key.trim() || state === 'sending') return;
    setState('sending');
    setUrl('');
    try {
      const res = await fetch('https://dev.to/api/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': key.trim() },
        body: JSON.stringify({ article: { title, body_markdown: markdown, published: false, tags: ['showdev', 'productivity', 'github'] } }),
      });
      if (!res.ok) throw new Error(`DEV said ${res.status}`);
      const data = (await res.json()) as { url?: string };
      setUrl(data.url ?? '');
      setState('idle');
      setKey('');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="rounded-2xl border bg-card text-card-foreground p-5 space-y-3 max-w-2xl">
      <p className="font-bold text-lg">Post to DEV as a draft</p>
      <p className="text-muted-foreground text-sm">Paste a DEV API key (Settings → Extensions). It goes straight to dev.to from your browser and is forgotten when you reload.</p>
      <Input
        type="password"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="DEV API key"
        autoComplete="off"
        spellCheck={false}
        className="font-mono text-sm"
      />
      <div className="flex items-center gap-3 flex-wrap">
        <Button onClick={publish} disabled={!key.trim() || state === 'sending'} className="rounded-full font-bold">
          {state === 'sending' ? 'Posting…' : <>Create DEV draft <PenLine size={16} aria-hidden="true" /></>}
        </Button>
        {url && <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Open your draft</a>}
      </div>
      {state === 'error' && <p className="text-destructive text-sm">DEV rejected it — check the key and try again.</p>}
    </div>
  );
}
