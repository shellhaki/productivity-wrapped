'use client';

import { useRouter } from 'next/navigation';

type App = { id: string; label: string; noun: string; enabled: boolean };

export function AppPicker({ apps }: { apps: App[] }) {
  const router = useRouter();
  return (
    <ul className="mt-10 divide-y divide-white/10">
      {apps.map((a) => (
        <li key={a.id} className="py-5">
          <form
            className="flex flex-col sm:flex-row sm:items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const h = String(new FormData(e.currentTarget).get('h') ?? '').trim().replace(/^[@~]/, '');
              if (h) router.push(`/apps/${a.id}/${encodeURIComponent(h)}`);
            }}
          >
            <span className="text-2xl sm:text-3xl font-black w-56">{a.label}</span>
            {a.enabled ? (
              <>
                <input name="h" required placeholder={`${a.noun} name`} aria-label={`${a.label} handle`} className="flex-1 bg-white/5 border border-white/15 rounded-lg px-3 py-3" autoCapitalize="none" spellCheck={false} />
                <button className="rounded-full bg-accent text-black font-bold px-6 py-3">Wrap</button>
              </>
            ) : (
              <span className="text-white/50">Switched off on this server (unofficial API).</span>
            )}
          </form>
        </li>
      ))}
    </ul>
  );
}
