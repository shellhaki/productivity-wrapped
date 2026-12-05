'use client';

import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function AliasForm() {
  const router = useRouter();
  const [alias, setAlias] = useState('');
  const [error, setError] = useState('');
  const reduce = useReducedMotion();

  const rise = (d: number) =>
    reduce ? {} : { initial: { y: 28, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const, delay: d } };
  return (
    <form
      className="w-full max-w-xl mx-auto"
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
      <motion.div {...rise(0)}>
        <Label
          htmlFor="alias"
          className="block text-center font-display font-black uppercase leading-[0.95] tracking-tight text-5xl sm:text-7xl text-foreground"
        >
          Your year built in public
        </Label>
      </motion.div>
      <motion.p {...rise(0.08)} className="mt-4 text-center text-lg text-muted-foreground max-w-xl mx-auto">
        Type an alias. We read public activity since 1 January 2026 and return a story with proof on every number.
      </motion.p>
      <motion.div {...rise(0.16)} className="mt-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-center">
        <div className="flex flex-1 min-w-0 items-center gap-2">
          <span aria-hidden="true" className="shrink-0 font-mono font-medium text-2xl text-foreground">@</span>
          <Input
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
            className="min-w-0 flex-1 h-12 rounded-full px-5 font-mono text-xl font-medium bg-secondary border-transparent focus-visible:ring-0"
          />
        </div>
        <Button type="submit" size="lg" className="rounded-full px-8 text-base font-bold shrink-0">
          Wrap it <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </motion.div>
      {error ? (
        <p id="alias-error" className="mt-3 text-center text-destructive">
          {error}
        </p>
      ) : (
        <p className="mt-3 text-center text-sm text-muted-foreground">Public data only · nothing linked until you tick it</p>
      )}
    </form>
  );
}
