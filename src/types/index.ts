export type Environment = 'staging' | 'production';
export type CertificateType = 'govbr' | 'icp_brasil';
/** 'sign' = token valid for one signature; 'session' = up to 100 signatures. */
export type SignMode = 'sign' | 'session';
export type HashInput = Buffer | Uint8Array | string;

export interface GovBRSignConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Default: 'staging'. */
  environment?: Environment;
  /** Overrides the OAuth server base URL (e.g. https://cas.iti.br). */
  authBaseUrl?: string;
  /** Overrides the signature API base URL (e.g. https://assinatura-api.iti.br). */
  apiBaseUrl?: string;
  /** HTTP timeout in ms. Default: 30000. */
  timeout?: number;
}

export interface ResolvedConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  environment: Environment;
  authBaseUrl: string;
  apiBaseUrl: string;
  timeout: number;
}

export interface AuthorizationUrlOptions {
  mode?: SignMode;
  certificates?: CertificateType[];
  state?: string;
  nonce?: string;
}

export interface AuthorizationUrlResult {
  url: string;
  state: string;
  nonce: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface SignPdfOptions {
  reason?: string;
  name?: string;
  location?: string;
  contactInfo?: string;
  /**
   * Hex characters reserved in /Contents for the PKCS#7 (capacity = value/2 bytes).
   * Default 32768 (16 KiB of DER).
   */
  signatureLength?: number;
  signingTime?: Date;
}
