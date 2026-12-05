# govbr-sign

[![npm version](https://badge.fury.io/js/govbr-sign.svg)](https://www.npmjs.com/package/govbr-sign)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[English](./README-en.md) | Português

Biblioteca **não oficial** em TypeScript/Node.js para a [API de Assinatura Eletrônica GOV.BR](https://manual-integracao-assinatura-eletronica.servicos.gov.br/pt-br/latest/) (ITI). Projeto irmão do [govbr-auth](https://github.com/mdiniz97/govbr-auth).

## Recursos

- Fluxo OAuth 2.0 do serviço de assinatura (`sign` e `signature_session`, certificados GOV.BR e ICP-Brasil)
- Certificado público do signatário (PEM)
- Assinatura de hash SHA-256 → PKCS#7 destacado
- Assinatura destacada de qualquer arquivo (`.p7s`)
- Assinatura **embutida em PDF** (ByteRange + `/Contents`), compatível com PDFs modernos (xref streams)
- Erros tipados (`INSUFFICIENT_LEVEL`, `CPF_IRREGULAR`, ...)
- TypeScript, CJS e ESM, Node >= 22

## Instalação

```bash
npm install govbr-sign
```

## Pré-requisitos

- Credenciais (`client_id`/`client_secret`) solicitadas por um Gestor Público no [portal de integração](https://www.gov.br/governodigital/pt-br/estrategias-e-governanca-digital/transformacao-digital/servico-de-integracao-aos-produtos-de-identidade-digital-gov.br).
- `redirect_uri` no domínio do órgão.
- O usuário precisa de conta **Prata ou Ouro**. Contas Bronze recebem `INSUFFICIENT_LEVEL`.
- Em homologação, o código de autorização por SMS pode ser substituído por `12345`.

## Uso

```ts
import { GovBRSign } from 'govbr-sign';

const sign = new GovBRSign({
  clientId: process.env.GOVBR_SIGN_CLIENT_ID!,
  clientSecret: process.env.GOVBR_SIGN_CLIENT_SECRET!,
  redirectUri: 'https://www.seuorgao.gov.br/assinar',
  environment: 'staging' // ou 'production'
});

// 1. Redirecionar o usuário
const { url, state } = sign.generateAuthorizationUrl({ mode: 'sign' });
// guarde `state` na sessão e redirecione para `url`

// 2. No callback: valide `state` e troque o code pelo token (validade ~10 min)
const { access_token } = await sign.getAccessToken(code);

// 3a. PDF com assinatura embutida
const signedPdf = await sign.signPdf(access_token, pdfBuffer, {
  reason: 'Aprovação do documento',
  location: 'Brasília - DF'
});

// 3b. Ou assinatura destacada (.p7s)
const p7s = await sign.signDetached(access_token, fileBuffer);

// 3c. Ou um hash SHA-256 já calculado (Buffer de 32 bytes ou base64)
const pkcs7 = await sign.signHash(access_token, hash);
```

### Vários documentos (sessão)

O escopo `sign` permite **uma** assinatura por token. Para lotes, use `mode: 'session'` (até 100 assinaturas):

```ts
const { url } = sign.generateAuthorizationUrl({ mode: 'session' });
// ...
const p7sList = await sign.signHashes(access_token, hashes);
// ou chame signPdf várias vezes com o mesmo token
```

### Tipo de certificado

```ts
sign.generateAuthorizationUrl({ certificates: ['govbr'] });                // padrão (avançada)
sign.generateAuthorizationUrl({ certificates: ['icp_brasil'] });           // qualificada
sign.generateAuthorizationUrl({ certificates: ['govbr', 'icp_brasil'] });  // usuário escolhe
```

### Certificado do signatário

```ts
const pem = await sign.getPublicCertificate(access_token);
```

### Integração com @signpdf

```ts
import { GovBRSigner } from 'govbr-sign';
const signer = new GovBRSigner((hash) => sign.signHash(access_token, hash));
// use `signer` com @signpdf/signpdf no seu próprio pipeline
```

Use `@signpdf/signpdf` **4.x** (a mesma major usada pelo govbr-sign) para que exista uma única cópia de `@signpdf/utils` instalada: o `SignPdf` verifica o signer com `instanceof Signer`, que falha se houver duas cópias.

### Opções de `signPdf`

| opção | descrição |
|---|---|
| `reason`, `name`, `location`, `contactInfo` | metadados do dicionário de assinatura |
| `signingTime` | data/hora da assinatura (padrão: agora) |
| `signatureLength` | caracteres hexadecimais reservados em `/Contents` (capacidade = valor/2 bytes). Padrão `32768` (16 KiB de PKCS#7) |

### Limitações

- **Uma assinatura por PDF** nesta versão (v0.1). O PDF é reescrito ao preparar o campo de assinatura, o que invalidaria assinaturas existentes; por isso, PDFs que já contêm assinatura são rejeitados com `PDF_ERROR`. Para várias assinaturas, use assinaturas destacadas (`.p7s`).

## Erros

Todos os erros são `GovBRSignError` com `code`, `statusCode` e `responseData`:

| code | quando |
|---|---|
| `INVALID_CONFIG` | configuração ou opções inválidas |
| `INVALID_HASH` | hash não tem 32 bytes / base64 inválido |
| `INVALID_CLIENT` | 401 no token: client_id/secret/redirect_uri |
| `INVALID_GRANT` | 400 no token: code inválido, expirado ou reutilizado |
| `UNAUTHORIZED` | 401 na API: token inválido, expirado ou já usado |
| `INSUFFICIENT_LEVEL` | conta Bronze (precisa Prata/Ouro) |
| `CPF_IRREGULAR` | CPF cancelado, nulo ou falecido |
| `FORBIDDEN` | outro 403 |
| `SESSION_LIMIT` | mais de 100 hashes |
| `PDF_ERROR` | PDF inválido/criptografado, PDF já assinado ou assinatura maior que o espaço reservado |
| `NETWORK_ERROR` / `HTTP_ERROR` | falhas de rede / outros status |

## Ambientes

| ambiente | OAuth | API |
|---|---|---|
| staging | `https://cas.staging.iti.br` | `https://assinatura-api.staging.iti.br` |
| production | `https://cas.iti.br` | `https://assinatura-api.iti.br` |

Os endereços de produção não constam no manual do ITI. Se forem diferentes, use `authBaseUrl` e `apiBaseUrl`.

## Validação

Documentos assinados em homologação: <https://validar.staging.iti.br>. Produção: <https://validar.iti.gov.br>.

## Aviso

Projeto não oficial, sem vínculo com o ITI ou o Governo Federal.

## Licença

MIT
