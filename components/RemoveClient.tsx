'use client';

import { useState } from 'react';
import { api } from './api';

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
        <p className="text-white/60">You can remove the code from your bio now.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3">
        <select value={source} onChange={(e) => { setSource(e.target.value as 'github' | 'dev'); setCode(''); }} className="bg-deep border border-white/15 rounded-lg px-3 py-3" aria-label="Profile type">
          <option value="github">GitHub</option>
          <option value="dev">DEV</option>
        </select>
        <input value={handle} onChange={(e) => { setHandle(e.target.value); setCode(''); }} placeholder="your handle" aria-label="Your handle" className="flex-1 bg-white/5 border border-white/15 rounded-lg px-3 py-3" autoCapitalize="none" spellCheck={false} />
        <button disabled={busy || !handle.trim()} onClick={() => call('start')} className="rounded-full bg-accent text-black font-bold px-6 py-3 disabled:opacity-40">Get a code</button>
      </div>
      {code && (
        <div className="space-y-3">
          <p>Put this code in your {source === 'github' ? 'GitHub' : 'DEV'} bio, then confirm. It works for one hour.</p>
          <p className="font-mono text-3xl font-bold text-accent select-all">{code}</p>
          <button disabled={busy} onClick={() => call('verify')} className="rounded-full bg-[#FF6B9A] text-black font-bold px-6 py-3 disabled:opacity-40">Delete my data and block my handle</button>
        </div>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
