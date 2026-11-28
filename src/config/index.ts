import { DEFAULT_TIMEOUT } from '../constants';
import { GovBRSignError } from '../errors';
import type { Environment, GovBRSignConfig, ResolvedConfig } from '../types';

export const ENVIRONMENTS: Record<Environment, { authBaseUrl: string; apiBaseUrl: string }> = {
  staging: {
    authBaseUrl: 'https://cas.staging.iti.br',
    apiBaseUrl: 'https://assinatura-api.staging.iti.br'
  },
  // Not listed in the ITI manual; override via authBaseUrl/apiBaseUrl if needed.
  production: {
    authBaseUrl: 'https://cas.iti.br',
    apiBaseUrl: 'https://assinatura-api.iti.br'
  }
};

const stripSlash = (url: string): string => url.replace(/\/+$/, '');

export function resolveConfig(config: GovBRSignConfig): ResolvedConfig {
  for (const key of ['clientId', 'clientSecret', 'redirectUri'] as const) {
    if (!config?.[key]) {
      throw new GovBRSignError(`${key} is required`, 'INVALID_CONFIG');
    }
  }
  const environment = config.environment ?? 'staging';
  if (!Object.hasOwn(ENVIRONMENTS, environment)) {
    throw new GovBRSignError(`Unknown environment: ${String(environment)}`, 'INVALID_CONFIG');
  }
  const defaults = ENVIRONMENTS[environment];
  return {
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: config.redirectUri,
    environment,
    authBaseUrl: stripSlash(config.authBaseUrl ?? defaults.authBaseUrl),
    apiBaseUrl: stripSlash(config.apiBaseUrl ?? defaults.apiBaseUrl),
    timeout: config.timeout ?? DEFAULT_TIMEOUT
  };
}
