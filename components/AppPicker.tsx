'use client';

import { useRouter } from 'next/navigation';
import { Button } from './ui/button';
import { Input } from './ui/input';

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
            <span className="font-display font-black uppercase tracking-tight text-2xl sm:text-3xl w-56">{a.label}</span>
            {a.enabled ? (
              <>
                <Input name="h" required placeholder={`${a.noun} name`} aria-label={`${a.label} handle`} className="flex-1" autoCapitalize="none" spellCheck={false} />
                <Button className="rounded-full font-bold">Wrap</Button>
              </>
            ) : (
              <span className="text-muted-foreground">Switched off on this server (unofficial API).</span>
            )}
          </form>
        </li>
      ))}
    </ul>
  );
}
