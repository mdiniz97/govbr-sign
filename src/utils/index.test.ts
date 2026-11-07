import { describe, expect, it } from 'vitest';
import { generateNonce, generateState, normalizeHash, sha256, sha256Base64 } from '.';
import { GovBRSignError } from '../errors';

const ABC_SHA256_B64 = 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=';

describe('sha256', () => {
  it('hashes strings and buffers', () => {
    expect(sha256('abc')).toHaveLength(32);
    expect(sha256Base64('abc')).toBe(ABC_SHA256_B64);
    expect(sha256Base64(Buffer.from('abc'))).toBe(ABC_SHA256_B64);
  });
});

describe('generateState/generateNonce', () => {
  it('returns distinct url-safe strings', () => {
    const a = generateState();
    const b = generateState();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateNonce()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe('normalizeHash', () => {
  it('accepts 32-byte buffers and base64 strings', () => {
    expect(normalizeHash(sha256('abc'))).toBe(ABC_SHA256_B64);
    expect(normalizeHash(new Uint8Array(sha256('abc')))).toBe(ABC_SHA256_B64);
    expect(normalizeHash(ABC_SHA256_B64)).toBe(ABC_SHA256_B64);
  });

  it('rejects wrong sizes and non-base64', () => {
    expect(() => normalizeHash(Buffer.alloc(20))).toThrow(GovBRSignError);
    expect(() => normalizeHash('not base64!!')).toThrow(/INVALID_HASH|32 bytes/);
    expect(() => normalizeHash(Buffer.alloc(16).toString('base64'))).toThrow(GovBRSignError);
  });
});
