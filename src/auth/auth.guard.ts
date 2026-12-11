import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AccessTokenPayload, AuthenticatedUser } from './auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { AccessTokenService } from './access-token.service';

interface AuthenticatedRequest {
  headers: { authorization?: string };
  user?: AuthenticatedUser;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly accessTokenService: AccessTokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);

    if (!match) {
      throw new UnauthorizedException('Bearer access token required');
    }

    let payload: AccessTokenPayload;
    try {
      payload = this.accessTokenService.verify(match[1]);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: payload.sid },
      select: {
        id: true,
        user_id: true,
        revoked_at: true,
        expires_at: true,
        user: {
          select: {
            id: true,
            is_active: true,
          },
        },
      },
    });

    if (
      !session ||
      session.user_id !== payload.sub ||
      session.revoked_at !== null ||
      session.expires_at <= new Date() ||
      !session.user.is_active
    ) {
      throw new UnauthorizedException('Session is no longer active');
    }

    request.user = {
      id: session.user.id,
      sessionId: session.id,
    };

    return true;
  }
}
