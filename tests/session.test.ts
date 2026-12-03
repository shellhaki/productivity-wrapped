import { describe, expect, it } from 'vitest';
import { signSession, verifySession } from '@/lib/session';
import { canView, isOwner, type WrapRow } from '@/lib/wraps';

const KEY = 'test-secret-0123456789';

const wrap = (o: Partial<WrapRow> = {}): WrapRow => ({
  id: 'w1', session: 'sess-a', handles: { github: 'octo' }, tz: 'UTC', stats: null, score: null, claimed: false, public: false, created_at: '', expires_at: null, ...o,
});

describe('signed session cookie', () => {
  it('round-trips', () => {
    expect(verifySession(signSession('abc', KEY), KEY)).toBe('abc');
  });
  it('rejects a tampered id, a wrong key, or junk', () => {
    const v = signSession('abc', KEY);
    expect(verifySession(v.replace('abc', 'abd'), KEY)).toBeNull();
    expect(verifySession(v, 'another-secret-0123456')).toBeNull();
    expect(verifySession('nodot', KEY)).toBeNull();
    expect(verifySession(undefined, KEY)).toBeNull();
  });
});

describe('who can open a wrap', () => {
  it('only the browser that made an unclaimed wrap', () => {
    expect(canView(wrap(), 'sess-a')).toBe(true);
    expect(canView(wrap(), 'sess-b')).toBe(false);
    expect(canView(wrap(), null)).toBe(false);
  });
  it('a public flag without a claim is not enough', () => {
    expect(canView(wrap({ public: true }), 'sess-b')).toBe(false);
  });
  it('anyone once claimed and published, but only the owner owns it', () => {
    const w = wrap({ claimed: true, public: true });
    expect(canView(w, 'sess-b')).toBe(true);
    expect(isOwner(w, 'sess-b')).toBe(false);
  });
});
