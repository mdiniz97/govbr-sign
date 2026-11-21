import axios, { type AxiosError } from 'axios';
import { GovBRSignError } from './errors';

function bodyToText(data: unknown): string {
  if (data == null) return '';
  if (typeof data === 'string') return data;
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  try {
    return JSON.stringify(data);
  } catch {
    return '';
  }
}

export interface SanitizedHttpError {
  name: string;
  message: string;
  code?: string;
  method?: string;
  url?: string;
}

/** Strips config (headers with bearer token, form body with client_secret) from an AxiosError. */
function sanitize(error: AxiosError): SanitizedHttpError {
  return {
    name: error.name,
    message: error.message,
    code: error.code,
    method: error.config?.method,
    url: error.config?.url
  };
}

export function toGovBRSignError(error: unknown, context: 'token' | 'api'): GovBRSignError {
  if (error instanceof GovBRSignError) return error;

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === undefined) {
      return new GovBRSignError(
        `Network error: ${error.message}`,
        'NETWORK_ERROR',
        undefined,
        undefined,
        sanitize(error)
      );
    }
    const text = bodyToText(error.response?.data);
    const make = (code: GovBRSignError['code'], message: string): GovBRSignError =>
      new GovBRSignError(message, code, status, text, sanitize(error));

    if (context === 'token') {
      if (status === 401)
        return make('INVALID_CLIENT', 'Invalid client_id, client_secret or redirect_uri');
      if (status === 400)
        return make('INVALID_GRANT', 'Authorization code is invalid, expired or already used');
    }
    if (context === 'api') {
      if (status === 401)
        return make('UNAUTHORIZED', 'Access token is missing, invalid or expired');
      if (status === 403) {
        if (/prata ou ouro/i.test(text)) return make('INSUFFICIENT_LEVEL', text);
        if (/cpf com situa/i.test(text)) return make('CPF_IRREGULAR', text);
        return make('FORBIDDEN', text || 'Forbidden');
      }
    }
    return make('HTTP_ERROR', `GOV.BR responded with HTTP ${status}`);
  }

  const message = error instanceof Error ? error.message : String(error);
  return new GovBRSignError(message, 'HTTP_ERROR', undefined, undefined, error);
}
