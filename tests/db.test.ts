import { describe, expect, it, vi } from 'vitest';
import { isDnsError, withDnsRetry } from '@/lib/db';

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
