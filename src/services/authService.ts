import type { AxiosInstance } from 'axios';
import { ENDPOINTS, SCOPES } from '../constants';
import { GovBRSignError } from '../errors';
import { toGovBRSignError } from '../http';
import type {
  AuthorizationUrlOptions,
  AuthorizationUrlResult,
  CertificateType,
  ResolvedConfig,
  TokenResponse
} from '../types';
import { generateNonce, generateState } from '../utils';

const CERTIFICATE_TYPES: readonly CertificateType[] = ['govbr', 'icp_brasil'];

export class AuthService {
  constructor(
    private readonly config: ResolvedConfig,
    private readonly http: AxiosInstance
  ) {}

  generateAuthorizationUrl(options: AuthorizationUrlOptions = {}): AuthorizationUrlResult {
    const mode = options.mode ?? 'sign';
    if (mode !== 'sign' && mode !== 'session') {
      throw new GovBRSignError(`Invalid mode: ${String(mode)}`, 'INVALID_CONFIG');
    }
    const certificates = options.certificates ?? ['govbr'];
    if (certificates.length === 0 || certificates.some((c) => !CERTIFICATE_TYPES.includes(c))) {
      throw new GovBRSignError(
        'certificates must contain "govbr" and/or "icp_brasil"',
        'INVALID_CONFIG'
      );
    }

    const scope = [
      mode === 'sign' ? SCOPES.SIGN : SCOPES.SIGNATURE_SESSION,
      ...new Set(certificates)
    ].join(' ');
    const state = options.state ?? generateState();
    const nonce = options.nonce ?? generateNonce();

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.clientId,
      scope,
      redirect_uri: this.config.redirectUri,
      state,
      nonce
    });

    return {
      url: `${this.config.authBaseUrl}${ENDPOINTS.AUTHORIZE}?${params.toString()}`,
      state,
      nonce
    };
  }

  async getAccessToken(code: string): Promise<TokenResponse> {
    if (!code) {
      throw new GovBRSignError('Authorization code is required', 'INVALID_GRANT');
    }
    const body = new URLSearchParams({
      code,
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      grant_type: 'authorization_code',
      redirect_uri: this.config.redirectUri
    });
    try {
      const response = await this.http.post<TokenResponse>(
        `${this.config.authBaseUrl}${ENDPOINTS.TOKEN}`,
        body.toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      );
      return response.data;
    } catch (error) {
      throw toGovBRSignError(error, 'token');
    }
  }
}
