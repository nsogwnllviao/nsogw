import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_USER_KEY, type AuthUser } from './auth-user';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Temporary bearer-as-user-id guard until Identity ships JWT validation.
 * Accepts: Authorization: Bearer <user-uuid>
 *
 * Allowed only in development and test — never in production or other envs.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const nodeEnv = this.config.get<string>('app.nodeEnv');
    if (nodeEnv !== 'development' && nodeEnv !== 'test') {
      throw new UnauthorizedException(
        'UUID bearer auth is disabled outside development/test; use Identity JWT',
      );
    }

    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      [AUTH_USER_KEY]?: AuthUser;
    }>();

    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication required');
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    // Guard against Prisma throwing on non-UUID bearer tokens (temp auth bridge).
    if (!UUID_RE.test(token)) {
      throw new UnauthorizedException('Invalid or inactive session');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: token },
      select: { id: true, role: true, email: true, status: true },
    });

    if (!user || user.status === 'suspended' || user.status === 'inactive') {
      throw new UnauthorizedException('Invalid or inactive session');
    }

    request[AUTH_USER_KEY] = {
      id: user.id,
      role: user.role,
      email: user.email,
      status: user.status,
    };

    return true;
  }
}
