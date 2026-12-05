# govbr-sign

[![npm version](https://badge.fury.io/js/govbr-sign.svg)](https://www.npmjs.com/package/govbr-sign)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[English] | [Português](./README.md)

**Unofficial** TypeScript/Node.js library for the [GOV.BR Electronic Signature API](https://manual-integracao-assinatura-eletronica.servicos.gov.br/pt-br/latest/) (ITI). Sister project of [govbr-auth](https://github.com/mdiniz97/govbr-auth).

## Features

- OAuth 2.0 flow of the signature service (`sign` and `signature_session`, GOV.BR and ICP-Brasil certificates)
- Signer's public certificate (PEM)
- SHA-256 hash signing → detached PKCS#7
- Detached signature of any file (`.p7s`)
- **Embedded PDF signature** (ByteRange + `/Contents`), compatible with modern PDFs (xref streams)
- Typed errors (`INSUFFICIENT_LEVEL`, `CPF_IRREGULAR`, ...)
- TypeScript, CJS and ESM, Node >= 22

## Installation

```bash
npm install govbr-sign
```

## Prerequisites

- Credentials (`client_id`/`client_secret`) requested by a Public Manager on the [integration portal](https://www.gov.br/governodigital/pt-br/estrategias-e-governanca-digital/transformacao-digital/servico-de-integracao-aos-produtos-de-identidade-digital-gov.br).
- A `redirect_uri` on the agency's domain.
- The user needs a **Silver or Gold** account. Bronze accounts receive `INSUFFICIENT_LEVEL`.
- In the staging environment, the SMS authorization code can be replaced by `12345`.

## Usage

```ts
import { GovBRSign } from 'govbr-sign';

const sign = new GovBRSign({
  clientId: process.env.GOVBR_SIGN_CLIENT_ID!,
  clientSecret: process.env.GOVBR_SIGN_CLIENT_SECRET!,
  redirectUri: 'https://www.seuorgao.gov.br/assinar',
  environment: 'staging' // or 'production'
});

// 1. Redirect the user
const { url, state } = sign.generateAuthorizationUrl({ mode: 'sign' });
// store `state` in the session and redirect to `url`

// 2. In the callback: validate `state` and exchange the code for the token (valid ~10 min)
const { access_token } = await sign.getAccessToken(code);

// 3a. PDF with embedded signature
const signedPdf = await sign.signPdf(access_token, pdfBuffer, {
  reason: 'Aprovação do documento',
  location: 'Brasília - DF'
});

// 3b. Or a detached signature (.p7s)
const p7s = await sign.signDetached(access_token, fileBuffer);

// 3c. Or an already computed SHA-256 hash (32-byte Buffer or base64)
const pkcs7 = await sign.signHash(access_token, hash);
```

### Multiple documents (session)

The `sign` scope allows **one** signature per token. For batches, use `mode: 'session'` (up to 100 signatures):

```ts
const { url } = sign.generateAuthorizationUrl({ mode: 'session' });
// ...
const p7sList = await sign.signHashes(access_token, hashes);
// or call signPdf several times with the same token
```

### Certificate type

```ts
sign.generateAuthorizationUrl({ certificates: ['govbr'] });                // default (advanced)
sign.generateAuthorizationUrl({ certificates: ['icp_brasil'] });           // qualified
sign.generateAuthorizationUrl({ certificates: ['govbr', 'icp_brasil'] });  // user chooses
```

### Signer's certificate

```ts
const pem = await sign.getPublicCertificate(access_token);
```

### @signpdf integration

```ts
import { GovBRSigner } from 'govbr-sign';
const signer = new GovBRSigner((hash) => sign.signHash(access_token, hash));
// use `signer` with @signpdf/signpdf in your own pipeline
```

Use `@signpdf/signpdf` **4.x** (the same major govbr-sign uses) so a single copy of `@signpdf/utils` is installed: `SignPdf` checks the signer with `instanceof Signer`, which fails when two copies exist.

### `signPdf` options

| option | description |
|---|---|
| `reason`, `name`, `location`, `contactInfo` | signature dictionary metadata |
| `signingTime` | signing date/time (default: now) |
| `signatureLength` | hex characters reserved in `/Contents` (capacity = value/2 bytes). Default `32768` (16 KiB of PKCS#7) |

### Limitations

- **One signature per PDF** in this version (v0.1). The PDF is rewritten when the signature field is prepared, which would invalidate existing signatures, so PDFs that already contain a signature are rejected with `PDF_ERROR`. For multiple signatures, use detached signatures (`.p7s`).

## Errors

All errors are `GovBRSignError` with `code`, `statusCode` and `responseData`:

| code | when |
|---|---|
| `INVALID_CONFIG` | invalid configuration or options |
| `INVALID_HASH` | hash is not 32 bytes / invalid base64 |
| `INVALID_CLIENT` | 401 on token: client_id/secret/redirect_uri |
| `INVALID_GRANT` | 400 on token: invalid, expired or reused code |
| `UNAUTHORIZED` | 401 on API: invalid, expired or already used token |
| `INSUFFICIENT_LEVEL` | Bronze account (needs Silver/Gold) |
| `CPF_IRREGULAR` | CPF cancelled, null or deceased |
| `FORBIDDEN` | other 403 |
| `SESSION_LIMIT` | more than 100 hashes |
| `PDF_ERROR` | invalid/encrypted PDF, already signed PDF or signature larger than the reserved space |
| `NETWORK_ERROR` / `HTTP_ERROR` | network failures / other statuses |

## Environments

| environment | OAuth | API |
|---|---|---|
| staging | `https://cas.staging.iti.br` | `https://assinatura-api.staging.iti.br` |
| production | `https://cas.iti.br` | `https://assinatura-api.iti.br` |

The production addresses are not listed in the ITI manual. If they differ, use `authBaseUrl` and `apiBaseUrl`.

## Validation

Documents signed in staging: <https://validar.staging.iti.br>. Production: <https://validar.iti.gov.br>.

## Disclaimer

Unofficial project, not affiliated with ITI or the Federal Government.

## License

MIT
