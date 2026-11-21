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
  /**
   * Underlying cause. Non-enumerable so it is not serialized by JSON.stringify/inspect.
   * For HTTP failures it is a sanitized summary (no headers or request body).
   */
  declare readonly originalError?: unknown;

  constructor(
    message: string,
    public readonly code: GovBRSignErrorCode,
    public readonly statusCode?: number,
    public readonly responseData?: unknown,
    originalError?: unknown
  ) {
    super(message);
    this.name = 'GovBRSignError';
    Object.defineProperty(this, 'originalError', {
      value: originalError,
      enumerable: false,
      writable: false,
      configurable: false
    });
    Error.captureStackTrace?.(this, this.constructor);
  }
}
