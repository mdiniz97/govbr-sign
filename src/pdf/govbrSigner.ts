import { Signer } from '@signpdf/utils';
import { sha256 } from '../utils';

/** Receives the SHA-256 of the PDF ByteRange and returns a detached PKCS#7 (DER). */
export type HashSigner = (hash: Buffer) => Promise<Buffer>;

/**
 * @signpdf Signer that delegates to the GOV.BR API (or any HashSigner).
 * Usage: new GovBRSigner((hash) => client.signHash(accessToken, hash))
 */
export class GovBRSigner extends Signer {
  constructor(private readonly hashSigner: HashSigner) {
    super();
  }

  async sign(pdfBuffer: Buffer): Promise<Buffer> {
    return this.hashSigner(sha256(pdfBuffer));
  }
}
