export { GovBRSign } from './client';
export { GovBRSignError } from './errors';
export type { GovBRSignErrorCode } from './errors';
export type {
  Environment,
  CertificateType,
  SignMode,
  HashInput,
  GovBRSignConfig,
  AuthorizationUrlOptions,
  AuthorizationUrlResult,
  TokenResponse,
  SignPdfOptions
} from './types';
export { ENVIRONMENTS } from './config';
export { SCOPES, ENDPOINTS, MAX_SESSION_SIGNATURES } from './constants';
export { sha256, sha256Base64, generateState, generateNonce } from './utils';
export { GovBRSigner } from './pdf/govbrSigner';
export type { HashSigner } from './pdf/govbrSigner';
export { preparePdf, signPdfWith, DEFAULT_SIGNATURE_LENGTH } from './pdf/signPdf';
