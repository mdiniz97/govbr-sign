import { http, HttpResponse } from 'msw';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { server } from './test/server';
import { GovBRSign, GovBRSignError, sha256Base64 } from '.';

const PKCS7 = Buffer.from('3082cafe', 'hex');
const client = new GovBRSign({
  clientId: 'id',
  clientSecret: 'secret',
  redirectUri: 'https://app.gov.br/cb'
});

describe('GovBRSign', () => {
  it('validates config', () => {
    expect(() => new GovBRSign({ clientId: '', clientSecret: 's', redirectUri: 'r' })).toThrow(
      GovBRSignError
    );
  });

  it('runs the full flow: url -> token -> signPdf', async () => {
    const { url } = client.generateAuthorizationUrl({ mode: 'sign' });
    expect(url).toContain('https://cas.staging.iti.br/oauth2.0/authorize?');

    const sent: string[] = [];
    server.use(
      http.post('https://cas.staging.iti.br/oauth2.0/token', () =>
        HttpResponse.json({ access_token: 'AT', token_type: 'bearer', expires_in: 600 })
      ),
      http.post(
        'https://assinatura-api.staging.iti.br/externo/v2/assinarPKCS7',
        async ({ request }) => {
          sent.push(((await request.json()) as { hashBase64: string }).hashBase64);
          return HttpResponse.arrayBuffer(new Uint8Array(PKCS7).buffer);
        }
      )
    );

    const { access_token } = await client.getAccessToken('code');
    const doc = await PDFDocument.create();
    doc.addPage();
    const signed = await client.signPdf(access_token, Buffer.from(await doc.save()));

    expect(signed.toString('latin1')).toContain(`<${PKCS7.toString('hex')}`);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(sent[0]).not.toBe(sha256Base64(Buffer.from(await doc.save())));
  });
});
