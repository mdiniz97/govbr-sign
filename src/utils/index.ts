import { createHash, randomBytes } from 'crypto';
import { GovBRSignError } from '../errors';
import type { HashInput } from '../types';

export function sha256(data: Buffer | Uint8Array | string): Buffer {
  return createHash('sha256').update(data).digest();
}

export function sha256Base64(data: Buffer | Uint8Array | string): string {
  return sha256(data).toString('base64');
}

export function generateState(): string {
  return randomBytes(32).toString('base64url');
}

export function generateNonce(): string {
  return randomBytes(32).toString('base64url');
}

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/** Returns the SHA-256 hash as base64, validating it is exactly 32 bytes. */
export function normalizeHash(hash: HashInput): string {
  let bytes: Buffer;
  if (typeof hash === 'string') {
    if (!BASE64_RE.test(hash)) {
      throw new GovBRSignError('INVALID_HASH: hash string must be base64', 'INVALID_HASH');
    }
    bytes = Buffer.from(hash, 'base64');
  } else {
    bytes = Buffer.from(hash);
  }
  if (bytes.length !== 32) {
    throw new GovBRSignError(
      `INVALID_HASH: SHA-256 hash must be 32 bytes, got ${bytes.length}`,
      'INVALID_HASH'
    );
  }
  return bytes.toString('base64');
}
