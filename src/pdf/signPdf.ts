import { pdflibAddPlaceholder } from '@signpdf/placeholder-pdf-lib';
import { SignPdf } from '@signpdf/signpdf';
import type { Signer } from '@signpdf/utils';
import { PDFArray, PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { GovBRSignError } from '../errors';
import type { SignPdfOptions } from '../types';

/** Hex characters reserved in /Contents (capacity = value/2 bytes = 16 KiB of PKCS#7). */
export const DEFAULT_SIGNATURE_LENGTH = 32768;
const SUBFILTER_ADOBE_PKCS7_DETACHED = 'adbe.pkcs7.detached';

function pdfError(message: string, error: unknown): GovBRSignError {
  const detail = error instanceof Error ? error.message : String(error);
  return new GovBRSignError(`${message}: ${detail}`, 'PDF_ERROR', undefined, undefined, error);
}

const ALREADY_SIGNED_MESSAGE =
  'PDF already contains a signature; multiple signatures are not supported in this version';

function alreadySigned(): GovBRSignError {
  return new GovBRSignError(ALREADY_SIGNED_MESSAGE, 'PDF_ERROR');
}

function hasSignatureField(fields: PDFArray | undefined, depth = 0): boolean {
  if (!fields || depth > 32) return false;
  for (let i = 0; i < fields.size(); i++) {
    const field = fields.lookupMaybe(i, PDFDict);
    if (!field) continue;
    if (field.lookupMaybe(PDFName.of('FT'), PDFName) === PDFName.of('Sig')) return true;
    if (hasSignatureField(field.lookupMaybe(PDFName.of('Kids'), PDFArray), depth + 1)) return true;
  }
  return false;
}

function hasAcroFormSignature(pdfDoc: PDFDocument): boolean {
  const acroForm = pdfDoc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
  return hasSignatureField(acroForm?.lookupMaybe(PDFName.of('Fields'), PDFArray));
}

/**
 * Loads the PDF, adds an empty signature field and re-saves without object streams.
 * The PDF is fully rewritten, so PDFs that are already signed are rejected (PDF_ERROR).
 */
export async function preparePdf(
  pdf: Buffer | Uint8Array,
  options: SignPdfOptions = {}
): Promise<Buffer> {
  if (Buffer.from(pdf.buffer, pdf.byteOffset, pdf.byteLength).includes('/ByteRange')) {
    throw alreadySigned();
  }
  try {
    const pdfDoc = await PDFDocument.load(pdf);
    if (hasAcroFormSignature(pdfDoc)) throw alreadySigned();
    pdflibAddPlaceholder({
      pdfDoc,
      reason: options.reason ?? 'Assinatura eletrônica GOV.BR',
      contactInfo: options.contactInfo ?? '',
      name: options.name ?? '',
      location: options.location ?? '',
      signingTime: options.signingTime,
      signatureLength: options.signatureLength ?? DEFAULT_SIGNATURE_LENGTH,
      subFilter: SUBFILTER_ADOBE_PKCS7_DETACHED,
      appName: 'govbr-sign'
    });
    return Buffer.from(await pdfDoc.save({ useObjectStreams: false }));
  } catch (error) {
    if (error instanceof GovBRSignError) throw error;
    throw pdfError('Failed to prepare PDF', error);
  }
}

/** Prepares the PDF and fills the placeholder using the given @signpdf Signer. */
export async function signPdfWith(
  signer: Signer,
  pdf: Buffer | Uint8Array,
  options: SignPdfOptions = {}
): Promise<Buffer> {
  const prepared = await preparePdf(pdf, options);
  try {
    return await new SignPdf().sign(prepared, signer, options.signingTime);
  } catch (error) {
    if (error instanceof GovBRSignError) throw error;
    throw pdfError('Failed to sign PDF', error);
  }
}
