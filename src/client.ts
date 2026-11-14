import axios from 'axios';
import { resolveConfig } from './config';
import { GovBRSigner } from './pdf/govbrSigner';
import { signPdfWith } from './pdf/signPdf';
import { AuthService } from './services/authService';
import { SignService } from './services/signService';
import type {
  AuthorizationUrlOptions,
  AuthorizationUrlResult,
  GovBRSignConfig,
  HashInput,
  SignPdfOptions,
  TokenResponse
} from './types';

export class GovBRSign {
  private readonly authService: AuthService;
  private readonly signService: SignService;

  constructor(config: GovBRSignConfig) {
    const resolved = resolveConfig(config);
    const http = axios.create({ timeout: resolved.timeout });
    this.authService = new AuthService(resolved, http);
    this.signService = new SignService(resolved, http);
  }

  /** URL to redirect the user to. Persist `state` and validate it on the callback. */
  generateAuthorizationUrl(options?: AuthorizationUrlOptions): AuthorizationUrlResult {
    return this.authService.generateAuthorizationUrl(options);
  }

  /** Exchanges the callback `code` for an access token (valid ~10 minutes). */
  getAccessToken(code: string): Promise<TokenResponse> {
    return this.authService.getAccessToken(code);
  }

  /** The signer's public certificate (PEM). */
  getPublicCertificate(accessToken: string): Promise<string> {
    return this.signService.getPublicCertificate(accessToken);
  }

  /** Signs a SHA-256 hash (32-byte Buffer or base64) and returns a detached PKCS#7 (DER). */
  signHash(accessToken: string, hash: HashInput): Promise<Buffer> {
    return this.signService.signHash(accessToken, hash);
  }

  /** Signs up to 100 hashes with a `session` token. */
  signHashes(accessToken: string, hashes: HashInput[]): Promise<Buffer[]> {
    return this.signService.signHashes(accessToken, hashes);
  }

  /** Hashes `data` and returns a detached PKCS#7 (.p7s). */
  signDetached(accessToken: string, data: Buffer | Uint8Array | string): Promise<Buffer> {
    return this.signService.signDetached(accessToken, data);
  }

  /** Returns the PDF with an embedded GOV.BR signature. Uses one signature of the token. */
  signPdf(
    accessToken: string,
    pdf: Buffer | Uint8Array,
    options?: SignPdfOptions
  ): Promise<Buffer> {
    const signer = new GovBRSigner((hash) => this.signService.signHash(accessToken, hash));
    return signPdfWith(signer, pdf, options);
  }
}
