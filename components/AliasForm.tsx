'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function AliasForm() {
  const router = useRouter();
  const [alias, setAlias] = useState('');
  const [error, setError] = useState('');
  return (
    <form
      className="w-full max-w-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        const a = alias.trim().replace(/^@/, '');
        if (!/^[A-Za-z0-9_.~-]{1,60}$/.test(a)) {
          setError('Use letters, numbers, dots, dashes or underscores.');
          return;
        }
        router.push(`/find/${encodeURIComponent(a)}`);
      }}
    >
      <label htmlFor="alias" className="block text-2xl sm:text-4xl font-semibold text-mist mb-6">
        What&apos;s your internet alias?
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id="alias"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={alias}
          onChange={(e) => {
            setAlias(e.target.value);
            setError('');
          }}
          placeholder="your-handle"
          aria-invalid={!!error}
          aria-describedby={error ? 'alias-error' : undefined}
          className="flex-1 min-w-0 w-full bg-transparent border-b-4 border-mist/40 focus:border-accent outline-none text-5xl sm:text-7xl font-bold py-3 placeholder:text-white/15"
        />
        <button type="submit" className="rounded-full bg-accent text-black text-xl font-bold px-8 py-4 active:scale-95 transition-transform">
          Wrap it
        </button>
      </div>
      {error && (
        <p id="alias-error" className="mt-3 text-[#FF6B9A]">
          {error}
        </p>
      )}
    </form>
  );
}
