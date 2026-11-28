import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { GovBRSignError } from '../errors';
import { sha256 } from '../utils';
import { GovBRSigner } from './govbrSigner';
import { DEFAULT_SIGNATURE_LENGTH, signPdfWith } from './signPdf';

const FAKE_PKCS7 = Buffer.from('3082abcdef0123456789', 'hex');

async function makePdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]).drawText('Documento de teste', { x: 10, y: 100, size: 12 });
  // default save() uses object streams / xref streams — the case placeholder-plain can't parse
  return Buffer.from(await doc.save());
}

function signedBytes(pdf: Buffer): Buffer {
  const m = /\/ByteRange \[(\d+) (\d+) (\d+) (\d+)\s*\]/.exec(pdf.toString('latin1'));
  if (!m) throw new Error('ByteRange not found');
  const [a, b, c, d] = m.slice(1).map(Number) as [number, number, number, number];
  return Buffer.concat([pdf.subarray(a, a + b), pdf.subarray(c, c + d)]);
}

describe('signPdfWith + GovBRSigner', () => {
  it('hashes the ByteRange and embeds the returned PKCS#7', async () => {
    const hashes: Buffer[] = [];
    const signer = new GovBRSigner((hash) => {
      hashes.push(hash);
      return Promise.resolve(FAKE_PKCS7);
    });

    const signed = await signPdfWith(signer, await makePdf(), {
      reason: 'Teste',
      name: 'Fulano',
      location: 'Brasília'
    });

    const text = signed.toString('latin1');
    expect(text.startsWith('%PDF-')).toBe(true);
    expect(text).toContain('/SubFilter /adbe.pkcs7.detached');
    expect(text).toContain(`<${FAKE_PKCS7.toString('hex')}`);
    expect(hashes).toHaveLength(1);
    expect(hashes[0]!.equals(sha256(signedBytes(signed)))).toBe(true);

    // still a loadable PDF
    await expect(PDFDocument.load(signed)).resolves.toBeDefined();
  });

  it('propagates GovBRSignError from the hash signer unchanged', async () => {
    const err = new GovBRSignError('nope', 'INSUFFICIENT_LEVEL', 403);
    const signer = new GovBRSigner(() => Promise.reject(err));
    await expect(signPdfWith(signer, await makePdf())).rejects.toBe(err);
  });

  it('wraps invalid PDFs and oversized signatures as PDF_ERROR', async () => {
    const ok = new GovBRSigner(() => Promise.resolve(FAKE_PKCS7));
    await expect(signPdfWith(ok, Buffer.from('not a pdf'))).rejects.toMatchObject({
      code: 'PDF_ERROR'
    });
    const big = new GovBRSigner(() => Promise.resolve(Buffer.alloc(200)));
    await expect(signPdfWith(big, await makePdf(), { signatureLength: 100 })).rejects.toMatchObject(
      { code: 'PDF_ERROR' }
    );
  });

  it('fits a signature of DEFAULT_SIGNATURE_LENGTH/2 bytes (length is hex chars)', async () => {
    expect(DEFAULT_SIGNATURE_LENGTH).toBe(32768);
    const size = DEFAULT_SIGNATURE_LENGTH / 2;
    const der = Buffer.alloc(size, 0xab);
    der[0] = 0x30;
    const signer = new GovBRSigner(() => Promise.resolve(der));
    const signed = await signPdfWith(signer, await makePdf());
    expect(signed.toString('latin1')).toContain(`<${der.toString('hex')}>`);
  });

  it('rejects PDFs that already contain a signature without calling the signer', async () => {
    const first = new GovBRSigner(() => Promise.resolve(FAKE_PKCS7));
    const signed = await signPdfWith(first, await makePdf());

    let calls = 0;
    const second = new GovBRSigner(() => {
      calls += 1;
      return Promise.resolve(FAKE_PKCS7);
    });
    const err = await signPdfWith(second, signed).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GovBRSignError);
    expect(err).toMatchObject({
      code: 'PDF_ERROR',
      message: expect.stringMatching(/already contains a signature/) as unknown
    });
    expect(calls).toBe(0);
  });

  it('rejects PDFs whose AcroForm has a /Sig field', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const field = doc.context.register(
      doc.context.obj({ FT: 'Sig', T: PDFString.of('Assinatura1') })
    );
    doc.catalog.set(PDFName.of('AcroForm'), doc.context.obj({ Fields: [field] }));
    const pdf = Buffer.from(await doc.save());
    expect(pdf.includes('/ByteRange')).toBe(false);
    const ok = new GovBRSigner(() => Promise.resolve(FAKE_PKCS7));
    await expect(signPdfWith(ok, pdf)).rejects.toMatchObject({
      code: 'PDF_ERROR',
      message: expect.stringMatching(/already contains a signature/) as unknown
    });
  });
});
