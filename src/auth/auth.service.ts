import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AccessTokenService } from './access-token.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { SessionMetadata } from './auth.types';
import { PrismaService } from '../prisma/prisma.service';

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_COST = 16_384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const DUMMY_PASSWORD_HASH = `scrypt$${Buffer.alloc(16).toString('base64url')}$${Buffer.alloc(SCRYPT_KEY_LENGTH).toString('base64url')}`;
const PROFILE_IMAGE_DIRECTORY = resolve(
  process.cwd(),
  'uploads/profile-images',
);
const PROFILE_IMAGE_URL_PREFIX = '/uploads/profile-images/';

interface UploadedProfileImage {
  buffer: Buffer;
  mimetype: string;
}

const PROFILE_IMAGE_FORMATS = [
  {
    mimeType: 'image/jpeg',
    extension: 'jpg',
    matches: (buffer: Buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  {
    mimeType: 'image/png',
    extension: 'png',
    matches: (buffer: Buffer) =>
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mimeType: 'image/webp',
    extension: 'webp',
    matches: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP',
  },
] as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessTokenService: AccessTokenService,
  ) {}

  async register(dto: RegisterDto, metadata: SessionMetadata) {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await this.hashPassword(dto.password);

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const user = await transaction.users.create({
          data: {
            first_name: dto.first_name.trim(),
            last_name: dto.last_name.trim(),
            email,
            password_hash: passwordHash,
          },
          select: {
            id: true,
            email: true,
            first_name: true,
            last_name: true,
          },
        });

        return this.createSession(user, metadata, transaction);
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto, metadata: SessionMetadata) {
    const user = await this.prisma.users.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        password_hash: true,
        is_active: true,
      },
    });

    const passwordMatches = await this.verifyPassword(
      dto.password,
      user?.password_hash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !user.is_active || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createSession(
      {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
      },
      metadata,
    );
  }

  async refresh(refreshToken: string) {
    const oldHash = this.hashRefreshToken(refreshToken);
    const session = await this.prisma.userSession.findUnique({
      where: { refresh_token_hash: oldHash },
      select: {
        id: true,
        user_id: true,
        refresh_token_hash: true,
        revoked_at: true,
        expires_at: true,
        user: {
          select: {
            id: true,
            email: true,
            first_name: true,
            last_name: true,
            is_active: true,
          },
        },
      },
    });
    const now = new Date();

    if (
      !session ||
      session.revoked_at !== null ||
      session.expires_at <= now ||
      !session.user.is_active
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const nextRefreshToken = randomBytes(32).toString('base64url');
    const nextHash = this.hashRefreshToken(nextRefreshToken);
    const accessToken = this.signAccessToken(session.user.id, session.id);
    const updated = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        refresh_token_hash: oldHash,
        revoked_at: null,
        expires_at: { gt: now },
      },
      data: { refresh_token_hash: nextHash },
    });

    if (updated.count !== 1) {
      throw new UnauthorizedException('Refresh token has already been used');
    }

    return {
      accessToken,
      refreshToken: nextRefreshToken,
      tokenType: 'Bearer' as const,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: this.toPublicUser(session.user),
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  async getMe(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        profile_image: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user || !user.is_active) {
      throw new UnauthorizedException('Account is unavailable');
    }

    return user;
  }

  async updateProfileImage(userId: string, image: UploadedProfileImage) {
    const format = PROFILE_IMAGE_FORMATS.find(
      (candidate) =>
        candidate.mimeType === image.mimetype &&
        candidate.matches(image.buffer),
    );
    if (!format) {
      throw new BadRequestException(
        'Only valid JPEG, PNG, and WebP images are supported',
      );
    }

    await mkdir(PROFILE_IMAGE_DIRECTORY, { recursive: true });
    const filename = `${randomUUID()}.${format.extension}`;
    await writeFile(resolve(PROFILE_IMAGE_DIRECTORY, filename), image.buffer, {
      flag: 'wx',
    });

    return this.prisma.users.update({
      where: { id: userId },
      data: { profile_image: `${PROFILE_IMAGE_URL_PREFIX}${filename}` },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        profile_image: true,
      },
    });
  }

  private async createSession(
    user: PublicUser,
    metadata: SessionMetadata,
    transaction: Prisma.TransactionClient = this.prisma,
  ) {
    const sessionId = randomUUID();
    const refreshToken = randomBytes(32).toString('base64url');
    const accessToken = this.accessTokenService.sign(user.id, sessionId);

    await transaction.userSession.create({
      data: {
        id: sessionId,
        user_id: user.id,
        refresh_token_hash: this.hashRefreshToken(refreshToken),
        ip_address: metadata.ipAddress?.slice(0, 45),
        user_agent: metadata.userAgent?.slice(0, 1024),
        expires_at: new Date(Date.now() + SESSION_TTL_MS),
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer' as const,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: this.toPublicUser(user),
    };
  }

  private signAccessToken(userId: string, sessionId: string) {
    return this.accessTokenService.sign(userId, sessionId);
  }

  private toPublicUser(user: PublicUser) {
    return {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
    };
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const derivedKey = await this.derivePasswordKey(password, salt);
    return `scrypt$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`;
  }

  private async verifyPassword(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    const [algorithm, encodedSalt, encodedKey, extra] = storedHash.split('$');
    if (
      algorithm !== 'scrypt' ||
      !encodedSalt ||
      !encodedKey ||
      extra !== undefined ||
      !/^[A-Za-z0-9_-]+$/.test(encodedSalt) ||
      !/^[A-Za-z0-9_-]+$/.test(encodedKey)
    ) {
      return false;
    }

    const salt = Buffer.from(encodedSalt, 'base64url');
    const expectedKey = Buffer.from(encodedKey, 'base64url');
    if (salt.length !== 16 || expectedKey.length !== SCRYPT_KEY_LENGTH) {
      return false;
    }

    const actualKey = await this.derivePasswordKey(password, salt);
    return timingSafeEqual(actualKey, expectedKey);
  }

  private async derivePasswordKey(
    password: string,
    salt: Buffer,
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(
        password,
        salt,
        SCRYPT_KEY_LENGTH,
        {
          N: SCRYPT_COST,
          r: SCRYPT_BLOCK_SIZE,
          p: SCRYPT_PARALLELIZATION,
          maxmem: 32 * 1024 * 1024,
        },
        (error, derivedKey) => {
          if (error) {
            reject(error);
          } else {
            resolve(derivedKey);
          }
        },
      );
    });
  }
}

interface PublicUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
}
