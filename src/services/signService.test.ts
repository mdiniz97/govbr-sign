import { inspect } from 'node:util';
import axios from 'axios';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/server';
import { resolveConfig } from '../config';
import { sha256, sha256Base64 } from '../utils';
import { SignService } from './signService';
import { GovBRSignError } from '../errors';

const config = resolveConfig({
  clientId: 'id',
  clientSecret: 'secret',
  redirectUri: 'https://app.gov.br/cb'
});
const service = new SignService(config, axios.create());
const API = 'https://assinatura-api.staging.iti.br/externo/v2';
const PKCS7 = Buffer.from('3082deadbeef', 'hex');
const PEM = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n';

function mockSign(received: string[] = [], auth: string[] = []) {
  server.use(
    http.post(`${API}/assinarPKCS7`, async ({ request }) => {
      auth.push(request.headers.get('authorization') ?? '');
      const body = (await request.json()) as { hashBase64: string };
      received.push(body.hashBase64);
      return HttpResponse.arrayBuffer(new Uint8Array(PKCS7).buffer, {
        headers: { 'Content-Type': 'application/octet-stream' }
      });
    })
  );
}

describe('getPublicCertificate', () => {
  it('returns PEM text with bearer auth', async () => {
    let auth = '';
    server.use(
      http.get(`${API}/certificadoPublico`, ({ request }) => {
        auth = request.headers.get('authorization') ?? '';
        return HttpResponse.text(PEM);
      })
    );
    await expect(service.getPublicCertificate('AT')).resolves.toBe(PEM);
    expect(auth).toBe('Bearer AT');
  });

  it.each([
    [
      'Cidadão não possui a identidade (Prata ou Ouro) necessária para uso da assinatura eletrônica digital.',
      'INSUFFICIENT_LEVEL'
    ],
    [
      'CPF com situação cancelada, nula ou falecido na Receita Federal não permite uso da assinatura eletrônica digital.',
      'CPF_IRREGULAR'
    ],
    ['outro motivo', 'FORBIDDEN']
  ])('maps 403 "%s" to %s', async (text, code) => {
    server.use(
      http.get(`${API}/certificadoPublico`, () => HttpResponse.text(text, { status: 403 }))
    );
    await expect(service.getPublicCertificate('AT')).rejects.toMatchObject({
      code,
      statusCode: 403
    });
  });

  it('maps 401 to UNAUTHORIZED', async () => {
    server.use(
      http.get(`${API}/certificadoPublico`, () => new HttpResponse(null, { status: 401 }))
    );
    await expect(service.getPublicCertificate('AT')).rejects.toMatchObject({
      code: 'UNAUTHORIZED'
    });
  });
});

describe('signHash', () => {
  it('sends hashBase64 and returns PKCS#7 bytes', async () => {
    const received: string[] = [];
    const auth: string[] = [];
    mockSign(received, auth);
    const result = await service.signHash('AT', sha256('doc'));
    expect(Buffer.isBuffer(result)).toBe(true);
    expect(result.equals(PKCS7)).toBe(true);
    expect(received).toEqual([sha256Base64('doc')]);
    expect(auth).toEqual(['Bearer AT']);
  });

  it('maps 403 on binary responses', async () => {
    server.use(
      http.post(`${API}/assinarPKCS7`, () =>
        HttpResponse.text('Cidadão não possui a identidade (Prata ou Ouro) necessária', {
          status: 403
        })
      )
    );
    await expect(service.signHash('AT', sha256('x'))).rejects.toMatchObject({
      code: 'INSUFFICIENT_LEVEL'
    });
  });

  it('does not leak the access token through the error', async () => {
    const token = 'leaky-access-token-0123456789';
    server.use(
      http.post(`${API}/assinarPKCS7`, () => HttpResponse.text('outro motivo', { status: 403 }))
    );
    const err = await service.signHash(token, sha256('x')).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GovBRSignError);
    expect(JSON.stringify(err)).not.toContain(token);
    expect(inspect(err, { depth: Infinity })).not.toContain(token);
  });

  it.each([
    ['an HTML page', () => HttpResponse.html('<html><body>Erro</body></html>')],
    ['an empty body', () => new HttpResponse(null, { status: 200 })]
  ])('rejects a 200 with %s as HTTP_ERROR', async (_label, resolver) => {
    server.use(http.post(`${API}/assinarPKCS7`, resolver));
    const err = await service.signHash('AT', sha256('x')).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GovBRSignError);
    expect(err).toMatchObject({
      code: 'HTTP_ERROR',
      message: 'Unexpected response from assinarPKCS7: not a PKCS#7'
    });
  });

  it('rejects invalid hashes before calling the API', async () => {
    await expect(service.signHash('AT', Buffer.alloc(5))).rejects.toMatchObject({
      code: 'INVALID_HASH'
    });
  });

  it('rejects empty token', async () => {
    await expect(service.signHash('', sha256('x'))).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('signHashes', () => {
  it('signs sequentially in order', async () => {
    const received: string[] = [];
    mockSign(received);
    const out = await service.signHashes('AT', [sha256('a'), sha256Base64('b')]);
    expect(out).toHaveLength(2);
    expect(received).toEqual([sha256Base64('a'), sha256Base64('b')]);
  });

  it('rejects more than 100 hashes', async () => {
    const hashes = Array.from({ length: 101 }, () => sha256('x'));
    await expect(service.signHashes('AT', hashes)).rejects.toMatchObject({ code: 'SESSION_LIMIT' });
  });

  it('validates every hash before signing any', async () => {
    const received: string[] = [];
    mockSign(received);
    await expect(service.signHashes('AT', [sha256('a'), 'bad!'])).rejects.toMatchObject({
      code: 'INVALID_HASH'
    });
    expect(received).toEqual([]);
  });
});

describe('signDetached', () => {
  it('hashes data and signs', async () => {
    const received: string[] = [];
    mockSign(received);
    await service.signDetached('AT', Buffer.from('conteudo'));
    expect(received).toEqual([sha256Base64('conteudo')]);
  });
});
