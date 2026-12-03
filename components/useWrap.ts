'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WrapResult } from '@/lib/build';
import type { SourceId, SourceStatus } from '@/lib/types';
import { api } from './api';

export type WrapView = {
  id: string;
  owner: boolean;
  claimed: boolean;
  public: boolean;
  handles: Partial<Record<SourceId, string>>;
  expiresAt: string | null;
  progress: Partial<Record<SourceId, SourceStatus>>;
  messages: Partial<Record<SourceId, string | null>>;
  result: WrapResult | null;
};

/** Loads a wrap; as owner, fetches each pending source in its own request, in parallel. */
export function useWrap(id: string) {
  const [view, setView] = useState<WrapView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(new Set<string>());

  const load = useCallback(async () => {
    const r = await api<WrapView>(`/api/wrap/${id}`);
    if (!r.ok) {
      setError(r.error.message);
      return null;
    }
    setView(r.data);
    return r.data;
  }, [id]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const v = await load();
      if (!v || !alive || !v.owner) return;
      const pending = (Object.keys(v.progress) as SourceId[]).filter((s) => v.progress[s] === 'pending' && !started.current.has(s));
      if (!pending.length) return;
      await Promise.all(
        pending.map(async (s) => {
          started.current.add(s);
          const r = await api<{ status: SourceStatus; message: string | null }>(`/api/wrap/${id}/source`, { body: { source: s } });
          if (!alive) return;
          setView((cur) =>
            cur && {
              ...cur,
              progress: { ...cur.progress, [s]: r.ok ? r.data.status : 'unavailable' },
              messages: { ...cur.messages, [s]: r.ok ? r.data.message : r.error.message },
            },
          );
        }),
      );
      if (alive) await load();
    })();
    return () => {
      alive = false;
    };
  }, [id, load]);

  return { view, error, reload: load };
}
