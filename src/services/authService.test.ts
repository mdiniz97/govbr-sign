import { inspect } from 'node:util';
import axios from 'axios';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/server';
import { resolveConfig } from '../config';
import { AuthService } from './authService';
import { GovBRSignError } from '../errors';

const config = resolveConfig({
  clientId: 'my-client',
  clientSecret: 'my-secret',
  redirectUri: 'https://app.gov.br/assinar'
});
const service = new AuthService(config, axios.create());
const TOKEN_URL = 'https://cas.staging.iti.br/oauth2.0/token';

describe('generateAuthorizationUrl', () => {
  it('builds sign + govbr by default', () => {
    const { url, state, nonce } = service.generateAuthorizationUrl();
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe('https://cas.staging.iti.br/oauth2.0/authorize');
    expect(u.searchParams.get('response_type')).toBe('code');
    expect(u.searchParams.get('client_id')).toBe('my-client');
    expect(u.searchParams.get('redirect_uri')).toBe('https://app.gov.br/assinar');
    expect(u.searchParams.get('scope')).toBe('sign govbr');
    expect(u.searchParams.get('state')).toBe(state);
    expect(u.searchParams.get('nonce')).toBe(nonce);
  });

  it('builds session with both certificate types and custom state', () => {
    const { url, state } = service.generateAuthorizationUrl({
      mode: 'session',
      certificates: ['govbr', 'icp_brasil', 'govbr'],
      state: 's1'
    });
    expect(state).toBe('s1');
    expect(new URL(url).searchParams.get('scope')).toBe('signature_session govbr icp_brasil');
  });

  it('rejects invalid options', () => {
    expect(() => service.generateAuthorizationUrl({ certificates: [] })).toThrow(GovBRSignError);
    expect(() => service.generateAuthorizationUrl({ mode: 'x' as never })).toThrow(/mode/);
  });
});

describe('getAccessToken', () => {
  it('posts form-encoded credentials and returns the token', async () => {
    let body = new URLSearchParams();
    let contentType: string | null = null;
    server.use(
      http.post(TOKEN_URL, async ({ request }) => {
        contentType = request.headers.get('content-type');
        body = new URLSearchParams(await request.text());
        return HttpResponse.json({ access_token: 'AT', token_type: 'bearer', expires_in: 600 });
      })
    );
    const token = await service.getAccessToken('the-code');
    expect(token).toEqual({ access_token: 'AT', token_type: 'bearer', expires_in: 600 });
    expect(contentType).toContain('application/x-www-form-urlencoded');
    expect(Object.fromEntries(body)).toEqual({
      code: 'the-code',
      client_id: 'my-client',
      client_secret: 'my-secret',
      grant_type: 'authorization_code',
      redirect_uri: 'https://app.gov.br/assinar'
    });
  });

  it.each([
    [401, 'INVALID_CLIENT'],
    [400, 'INVALID_GRANT'],
    [500, 'HTTP_ERROR']
  ])('maps %i to %s', async (status, code) => {
    server.use(http.post(TOKEN_URL, () => HttpResponse.json({ error: 'x' }, { status })));
    await expect(service.getAccessToken('c')).rejects.toMatchObject({ code, statusCode: status });
  });

  it('does not leak the client secret through the error', async () => {
    server.use(http.post(TOKEN_URL, () => HttpResponse.json({ error: 'x' }, { status: 401 })));
    const err = await service.getAccessToken('c').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GovBRSignError);
    expect(JSON.stringify(err)).not.toContain('my-secret');
    expect(inspect(err, { depth: Infinity })).not.toContain('my-secret');
    expect((err as GovBRSignError).originalError).toMatchObject({ code: 'ERR_BAD_REQUEST' });
  });

  it('maps network failures', async () => {
    server.use(http.post(TOKEN_URL, () => HttpResponse.error()));
    await expect(service.getAccessToken('c')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('requires a code', async () => {
    await expect(service.getAccessToken('')).rejects.toMatchObject({ code: 'INVALID_GRANT' });
  });
});
