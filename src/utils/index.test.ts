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

  it.each([
    ['a 20-byte buffer', Buffer.alloc(20), /32 bytes, got 20/],
    ['a non-base64 string', 'not base64!!', /must be base64/],
    ['a 16-byte base64 string', Buffer.alloc(16).toString('base64'), /32 bytes, got 16/]
  ])('rejects %s with INVALID_HASH', (_label, input, message) => {
    let caught: unknown;
    try {
      normalizeHash(input);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(GovBRSignError);
    expect(caught).toMatchObject({ code: 'INVALID_HASH' });
    expect((caught as GovBRSignError).message).toMatch(message);
    expect((caught as GovBRSignError).message).not.toMatch(/^INVALID_HASH/);
  });
});
