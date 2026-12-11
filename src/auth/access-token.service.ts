import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { AccessTokenPayload } from './auth.types';

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const JWT_HEADER = Buffer.from(
  JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
).toString('base64url');

@Injectable()
export class AccessTokenService {
  private readonly secret: string;

  constructor(configService: ConfigService) {
    this.secret = configService.getOrThrow<string>('AUTH_ACCESS_TOKEN_SECRET');
    if (Buffer.byteLength(this.secret) < 32) {
      throw new Error('AUTH_ACCESS_TOKEN_SECRET must be at least 32 bytes');
    }
  }

  sign(userId: string, sessionId: string): string {
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
        sid: sessionId,
        iat: now,
        exp: now + ACCESS_TOKEN_TTL_SECONDS,
      }),
    ).toString('base64url');
    const signingInput = `${JWT_HEADER}.${payload}`;
    return `${signingInput}.${this.signInput(signingInput)}`;
  }

  verify(token: string): AccessTokenPayload {
    if (token.length > 4096) {
      throw new Error('Invalid access token');
    }

    const parts = token.split('.');
    if (
      parts.length !== 3 ||
      parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))
    ) {
      throw new Error('Invalid access token');
    }

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const expectedSignature = Buffer.from(
      this.signInput(signingInput),
      'base64url',
    );
    const receivedSignature = Buffer.from(encodedSignature, 'base64url');
    if (
      expectedSignature.length !== receivedSignature.length ||
      !timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      throw new Error('Invalid access token');
    }

    let header: unknown;
    let payload: unknown;
    try {
      header = JSON.parse(
        Buffer.from(encodedHeader, 'base64url').toString('utf8'),
      );
      payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      );
    } catch {
      throw new Error('Invalid access token');
    }

    if (
      !header ||
      typeof header !== 'object' ||
      (header as { alg?: unknown }).alg !== 'HS256' ||
      (header as { typ?: unknown }).typ !== 'JWT' ||
      !payload ||
      typeof payload !== 'object'
    ) {
      throw new Error('Invalid access token');
    }

    const claims = payload as Partial<AccessTokenPayload> & {
      exp?: unknown;
    };
    if (
      typeof claims.sub !== 'string' ||
      claims.sub.length === 0 ||
      typeof claims.sid !== 'string' ||
      claims.sid.length === 0 ||
      typeof claims.exp !== 'number' ||
      !Number.isInteger(claims.exp) ||
      claims.exp <= Math.floor(Date.now() / 1000)
    ) {
      throw new Error('Invalid or expired access token');
    }

    return { sub: claims.sub, sid: claims.sid };
  }

  private signInput(input: string): string {
    return createHmac('sha256', this.secret).update(input).digest('base64url');
  }
}
