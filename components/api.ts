'use client';

export type ApiError = { error: string; message: string; [k: string]: unknown };

export async function api<T>(url: string, init?: { method?: string; body?: unknown; timeoutMs?: number }): Promise<{ ok: true; data: T } | { ok: false; status: number; error: ApiError }> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? (init?.body ? 'POST' : 'GET'),
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      credentials: 'same-origin',
      // Never spin forever: the row flips to an error with a retry instead.
      signal: AbortSignal.timeout(init?.timeoutMs ?? 30_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, status: res.status, error: (json as ApiError) ?? { error: 'http', message: `Request failed (${res.status}).` } };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, status: 0, error: { error: 'network', message: 'Network error. Check your connection and try again.' } };
  }
}

export const fmt = (n: number) => n.toLocaleString('en-US');
