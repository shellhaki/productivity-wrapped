import { vi } from 'vitest';

type Route = { match: (url: string, init?: RequestInit) => boolean; status?: number; json?: unknown; text?: string; headers?: Record<string, string> };

/** Fake fetch at the network boundary: first matching route answers; anything else fails the test. */
export function mockFetch(routes: Route[]) {
  const calls: string[] = [];
  const fn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    const r = routes.find((x) => x.match(url, init));
    if (!r) throw new Error(`unexpected fetch ${url}`);
    const body = r.text ?? JSON.stringify(r.json);
    return new Response(body, { status: r.status ?? 200, headers: r.headers });
  });
  vi.stubGlobal('fetch', fn);
  return { fn, calls };
}

export const gqlBody = (init?: RequestInit) => String(init?.body ?? '');
