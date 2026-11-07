export const SCOPES = {
  SIGN: 'sign',
  SIGNATURE_SESSION: 'signature_session',
  GOVBR: 'govbr',
  ICP_BRASIL: 'icp_brasil'
} as const;

export const ENDPOINTS = {
  AUTHORIZE: '/oauth2.0/authorize',
  TOKEN: '/oauth2.0/token',
  PUBLIC_CERTIFICATE: '/externo/v2/certificadoPublico',
  SIGN_PKCS7: '/externo/v2/assinarPKCS7'
} as const;

/** Max hashes per `signature_session` token, per the ITI manual. */
export const MAX_SESSION_SIGNATURES = 100;

export const DEFAULT_TIMEOUT = 30000;
