'use client';

import { useRouter } from 'next/navigation';
import { use, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { SOURCE_LABELS } from '@/lib/story';
import type { Profile, SourceId } from '@/lib/types';
import { api } from './api';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Skeleton } from './ui/skeleton';

type Row = { handle: string; status: 'loading' | 'found' | 'not_found' | 'error' | 'invalid' | 'blocked' | 'disabled'; profile?: Profile; message?: string; ticked: boolean };
type Lookup = { status: string; profile?: Profile; message?: string };

export function FindClient({ params, sources }: { params: Promise<{ alias: string }>; sources: SourceId[] }) {
  const alias = decodeURIComponent(use(params).alias);
  const router = useRouter();
  const [rows, setRows] = useState<Partial<Record<SourceId, Row>>>(() => Object.fromEntries(sources.map((s) => [s, { handle: alias, status: 'loading', ticked: false }])));
  const detectedTz = useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    () => 'UTC',
  );
  const [chosenTz, setTz] = useState<string | null>(null);
  const tz = chosenTz ?? detectedTz;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const zones = useMemo(() => (typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC']), []);

  const fetchLookup = async (s: SourceId, handle: string) => {
    const res = await api<Lookup>('/api/lookup', { body: { source: s, handle } });
    setRows((r) => {
      const row: Row = { handle, ticked: false, status: 'error' };
      if (!res.ok) return { ...r, [s]: { ...row, message: res.error.message } };
      const st = res.data.status;
      return { ...r, [s]: { ...row, status: (['found', 'not_found', 'invalid', 'blocked', 'disabled'].includes(st) ? st : 'error') as Row['status'], profile: res.data.profile, message: res.data.message } };
    });
  };

  const look = (s: SourceId, handle: string) => {
    setRows((r) => ({ ...r, [s]: { handle, status: 'loading', ticked: false } }));
    fetchLookup(s, handle);
  };

  useEffect(() => {
    sources.forEach((s) => fetchLookup(s, alias));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alias]);

  const ticked = (Object.entries(rows) as [SourceId, Row][]).filter(([, r]) => r.ticked && r.status === 'found' && r.profile);

  const create = async () => {
    setBusy(true);
    setError('');
    const handles = Object.fromEntries(ticked.map(([s, r]) => [s, r.profile!.handle]));
    const res = await api<{ id: string }>('/api/wrap', { body: { handles, tz } });
    if (!res.ok) {
      setError(res.error.message);
      setBusy(false);
      return;
    }
    router.push(`/w/${res.data.id}`);
  };

  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-4xl w-full mx-auto">
      <h1 className="font-display font-black uppercase tracking-tight leading-[0.95] text-5xl sm:text-7xl">Which of these are you?</h1>
      <p className="text-muted-foreground mt-4 max-w-2xl">Step 1 of 2. The same name on two sites can be two different people. Tick only the profiles that are yours. Nothing is combined until you do.</p>
      <ul className="mt-10 divide-y divide-white/10">
        {sources.map((s) => {
          const r = rows[s]!;
          return (
            <li key={s} className="py-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-36 shrink-0 text-xl font-bold">{SOURCE_LABELS[s]}</div>
              <div className="flex-1 min-w-0">
                {r.status === 'loading' && <Skeleton className="h-10 w-64" />}
                {r.status === 'found' && r.profile && (
                  <Label className="flex items-center gap-4 cursor-pointer text-base">
                    <Checkbox checked={r.ticked} onCheckedChange={(v) => setRows((x) => ({ ...x, [s]: { ...r, ticked: v === true } }))} className="size-6" />
                    {r.profile.avatarUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.profile.avatarUrl} alt="" width={40} height={40} className="rounded-full" loading="lazy" />
                    )}
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{r.profile.displayName ?? r.profile.handle} <span className="text-muted-foreground font-mono">@{r.profile.handle}</span></span>
                      <span className="block text-muted-foreground text-sm">{r.profile.summary} · <a href={r.profile.url} target="_blank" rel="noopener noreferrer nofollow" className="underline">view</a> · this is me</span>
                    </span>
                  </Label>
                )}
                {r.status !== 'loading' && r.status !== 'found' && <p className={r.status === 'error' ? 'text-destructive' : 'text-muted-foreground'}>{r.message ?? 'Not found.'}</p>}
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget).get('h');
                  if (typeof v === 'string' && v.trim()) look(s, v.trim());
                }}
              >
                <Input name="h" defaultValue={r.handle} aria-label={`${SOURCE_LABELS[s]} handle`} className="w-40" autoCapitalize="none" spellCheck={false} />
                <Button variant="outline" size="sm">Change</Button>
              </form>
            </li>
          );
        })}
      </ul>
      <div className="mt-10 flex flex-col gap-3 max-w-md">
        <Label htmlFor="tz">Your time zone (used for days, weekdays and late nights)</Label>
        <Select value={tz} onValueChange={(v) => setTz(v)}>
          <SelectTrigger id="tz"><SelectValue /></SelectTrigger>
          <SelectContent>{zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Button disabled={!ticked.length || busy} onClick={create} size="lg" className="mt-10 rounded-full text-lg font-bold px-8">
        {busy ? 'Starting…' : ticked.length ? `Wrap ${ticked.length} profile${ticked.length > 1 ? 's' : ''}` : 'Tick at least one profile'}
      </Button>
      {error && <p className="mt-4 text-destructive" role="alert">{error}</p>}
    </main>
  );
}
