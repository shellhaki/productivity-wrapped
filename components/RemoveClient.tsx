'use client';

import { useState } from 'react';
import { api } from './api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export function RemoveClient() {
  const [source, setSource] = useState<'github' | 'dev'>('github');
  const [handle, setHandle] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const call = async (step: 'start' | 'verify') => {
    setBusy(true);
    setMsg('');
    const r = await api<{ code?: string; removed?: boolean; blocked?: string[]; message?: string }>('/api/remove', { body: { step, source, handle } });
    setBusy(false);
    if (!r.ok) return setMsg(r.error.message);
    if (step === 'start' && r.data.code) setCode(r.data.code);
    if (r.data.removed) setDone(r.data.blocked ?? []);
    else if (r.data.message) setMsg(r.data.message);
  };

  if (done) {
    return (
      <div className="space-y-3">
        <p className="text-2xl font-bold">Deleted and blocked.</p>
        <ul className="list-disc pl-6">{done.map((d) => <li key={d}>{d}</li>)}</ul>
        <p className="text-muted-foreground">You can remove the code from your bio now.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3">
        <Select value={source} onValueChange={(v) => { setSource(v as 'github' | 'dev'); setCode(''); }}>
          <SelectTrigger aria-label="Profile type"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="github">GitHub</SelectItem>
            <SelectItem value="dev">DEV</SelectItem>
          </SelectContent>
        </Select>
        <Input value={handle} onChange={(e) => { setHandle(e.target.value); setCode(''); }} placeholder="your handle" aria-label="Your handle" className="flex-1" autoCapitalize="none" spellCheck={false} />
        <Button disabled={busy || !handle.trim()} onClick={() => call('start')} className="rounded-full font-bold">Get a code</Button>
      </div>
      {code && (
        <div className="space-y-3">
          <p>Put this code in your {source === 'github' ? 'GitHub' : 'DEV'} bio, then confirm. It works for one hour.</p>
          <p className="font-mono text-3xl font-medium text-primary select-all">{code}</p>
          <Button variant="destructive" disabled={busy} onClick={() => call('verify')} className="rounded-full font-bold">Delete my data and block my handle</Button>
        </div>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
