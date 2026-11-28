import { describe, expect, it } from 'vitest';
import { resolveConfig } from '.';

const base = { clientId: 'id', clientSecret: 'secret', redirectUri: 'https://app.gov.br/cb' };

describe('resolveConfig', () => {
  it('defaults to staging', () => {
    const c = resolveConfig(base);
    expect(c.environment).toBe('staging');
    expect(c.authBaseUrl).toBe('https://cas.staging.iti.br');
    expect(c.apiBaseUrl).toBe('https://assinatura-api.staging.iti.br');
    expect(c.timeout).toBe(30000);
  });

  it('uses production hosts and overrides', () => {
    expect(resolveConfig({ ...base, environment: 'production' }).authBaseUrl).toBe(
      'https://cas.iti.br'
    );
    const c = resolveConfig({ ...base, apiBaseUrl: 'https://x.example/', timeout: 5 });
    expect(c.apiBaseUrl).toBe('https://x.example');
    expect(c.timeout).toBe(5);
  });

  it('rejects missing fields and unknown env', () => {
    expect(() => resolveConfig({ ...base, clientSecret: '' })).toThrow(/clientSecret/);
    expect(() => resolveConfig({ ...base, environment: 'dev' as never })).toThrow(/environment/);
    expect(() => resolveConfig({ ...base, environment: 'toString' as never })).toThrow(
      /environment/
    );
  });
});
