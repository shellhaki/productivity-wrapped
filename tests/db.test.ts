import { describe, expect, it, vi } from 'vitest';
import { isDnsError, isTransientDbError, withDbRetry, withDnsRetry } from '@/lib/db';

const dnsErr = () => Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND', syscall: 'getaddrinfo' });

describe('isDnsError', () => {
  it('matches DNS failures only', () => {
    expect(isDnsError(dnsErr())).toBe(true);
    expect(isDnsError(Object.assign(new Error('x'), { code: 'EAI_AGAIN' }))).toBe(true);
    expect(isDnsError(Object.assign(new Error('x'), { code: 'ECONNRESET' }))).toBe(false);
    expect(isDnsError(null)).toBe(false);
    expect(isDnsError('ENOTFOUND')).toBe(false);
  });
});

describe('isTransientDbError', () => {
  it('matches dropped connections with and without a code', () => {
    expect(isTransientDbError(new Error('Connection terminated unexpectedly'))).toBe(true);
    expect(isTransientDbError(new Error('Connection terminated due to connection timeout'))).toBe(true);
    expect(isTransientDbError(Object.assign(new Error('x'), { code: 'ECONNRESET' }))).toBe(true);
    expect(isTransientDbError(Object.assign(new Error('x'), { code: 'ETIMEDOUT' }))).toBe(true);
    expect(isTransientDbError(Object.assign(new Error('x'), { code: 'EPIPE' }))).toBe(true);
  });
  it('includes DNS failures (nothing was sent)', () => {
    expect(isTransientDbError(dnsErr())).toBe(true);
  });
  it('rejects statement timeouts, constraint violations and garbage', () => {
    expect(isTransientDbError(new Error('canceling statement due to statement timeout'))).toBe(false);
    expect(isTransientDbError(Object.assign(new Error('x'), { code: '23505' }))).toBe(false);
    expect(isTransientDbError(null)).toBe(false);
  });
});

describe('withDbRetry', () => {
  const dropped = () => new Error('Connection terminated unexpectedly');
  it('retries a read once after a dropped connection, then returns', async () => {
    const fn = vi.fn(async () => 7).mockRejectedValueOnce(dropped());
    await expect(withDbRetry(fn, true, 1)).resolves.toBe(7);
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('throws after two dropped connections on a read', async () => {
    const fn = vi.fn(async () => { throw dropped(); });
    await expect(withDbRetry(fn, true, 1)).rejects.toThrow('Connection terminated');
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('never retries a write on a dropped connection', async () => {
    const fn = vi.fn(async () => { throw dropped(); });
    await expect(withDbRetry(fn, false, 1)).rejects.toThrow('Connection terminated');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('still retries DNS failures for writes (nothing was sent)', async () => {
    const fn = vi.fn(async () => 7).mockRejectedValueOnce(dnsErr());
    await expect(withDbRetry(fn, false, 1)).resolves.toBe(7);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
describe('withDnsRetry', () => {
  it('returns first-try success without retrying', async () => {
    const fn = vi.fn(async () => 42);
    await expect(withDnsRetry(fn, 1)).resolves.toBe(42);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('retries once after a DNS failure, then returns', async () => {
    const fn = vi.fn(async () => 7).mockRejectedValueOnce(dnsErr());
    await expect(withDnsRetry(fn, 1)).resolves.toBe(7);
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('throws after two DNS failures', async () => {
    const fn = vi.fn(async () => { throw dnsErr(); });
    await expect(withDnsRetry(fn, 1)).rejects.toThrow('ENOTFOUND');
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('does not retry non-DNS errors', async () => {
    const fn = vi.fn(async () => { throw Object.assign(new Error('boom'), { code: 'ECONNRESET' }); });
    await expect(withDnsRetry(fn, 1)).rejects.toThrow('boom');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
