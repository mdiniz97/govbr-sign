import type { AxiosInstance } from 'axios';
import { ENDPOINTS, MAX_SESSION_SIGNATURES } from '../constants';
import { GovBRSignError } from '../errors';
import { toGovBRSignError } from '../http';
import type { HashInput, ResolvedConfig } from '../types';
import { normalizeHash, sha256 } from '../utils';

export class SignService {
  constructor(
    private readonly config: ResolvedConfig,
    private readonly http: AxiosInstance
  ) {}

  async getPublicCertificate(accessToken: string): Promise<string> {
    const headers = this.authHeaders(accessToken);
    try {
      const response = await this.http.get<string>(
        `${this.config.apiBaseUrl}${ENDPOINTS.PUBLIC_CERTIFICATE}`,
        { headers, responseType: 'text' }
      );
      return response.data;
    } catch (error) {
      throw toGovBRSignError(error, 'api');
    }
  }

  async signHash(accessToken: string, hash: HashInput): Promise<Buffer> {
    const headers = this.authHeaders(accessToken);
    const hashBase64 = normalizeHash(hash);
    return this.postHash(headers, hashBase64);
  }

  async signHashes(accessToken: string, hashes: HashInput[]): Promise<Buffer[]> {
    if (hashes.length > MAX_SESSION_SIGNATURES) {
      throw new GovBRSignError(
        `A signature session allows at most ${MAX_SESSION_SIGNATURES} hashes, got ${hashes.length}`,
        'SESSION_LIMIT'
      );
    }
    const headers = this.authHeaders(accessToken);
    const normalized = hashes.map((h) => normalizeHash(h));
    const results: Buffer[] = [];
    for (const hashBase64 of normalized) {
      results.push(await this.postHash(headers, hashBase64));
    }
    return results;
  }

  async signDetached(accessToken: string, data: Buffer | Uint8Array | string): Promise<Buffer> {
    return this.signHash(accessToken, sha256(data));
  }

  private authHeaders(accessToken: string): Record<string, string> {
    if (!accessToken) {
      throw new GovBRSignError('Access token is required', 'UNAUTHORIZED');
    }
    return { Authorization: `Bearer ${accessToken}` };
  }

  private async postHash(headers: Record<string, string>, hashBase64: string): Promise<Buffer> {
    try {
      const response = await this.http.post<ArrayBuffer>(
        `${this.config.apiBaseUrl}${ENDPOINTS.SIGN_PKCS7}`,
        { hashBase64 },
        {
          headers: { ...headers, 'Content-Type': 'application/json' },
          responseType: 'arraybuffer'
        }
      );
      const pkcs7 = Buffer.from(response.data);
      // A DER-encoded PKCS#7 ContentInfo always starts with a SEQUENCE tag (0x30).
      if (pkcs7.length === 0 || pkcs7[0] !== 0x30) {
        throw new GovBRSignError(
          'Unexpected response from assinarPKCS7: not a PKCS#7',
          'HTTP_ERROR',
          response.status
        );
      }
      return pkcs7;
    } catch (error) {
      throw toGovBRSignError(error, 'api');
    }
  }
}
