export type GovBRSignErrorCode =
  | 'INVALID_CONFIG'
  | 'INVALID_HASH'
  | 'INVALID_CLIENT'
  | 'INVALID_GRANT'
  | 'INSUFFICIENT_LEVEL'
  | 'CPF_IRREGULAR'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'SESSION_LIMIT'
  | 'PDF_ERROR'
  | 'NETWORK_ERROR'
  | 'HTTP_ERROR';

export class GovBRSignError extends Error {
  constructor(
    message: string,
    public readonly code: GovBRSignErrorCode,
    public readonly statusCode?: number,
    public readonly responseData?: unknown,
    public readonly originalError?: unknown
  ) {
    super(message);
    this.name = 'GovBRSignError';
    Error.captureStackTrace?.(this, this.constructor);
  }
}
