import { Body, Controller, HttpCode, Post, UseFilters } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AUTH_RATE_LIMIT } from '../../common/http/rate-limit';
import { IdentityFacade } from './application/identity.facade';
import { AuthTokensResponseDto, OkResponseDto } from './dto/auth-response.dto';
import {
  LoginDto,
  LogoutDto,
  PasswordResetRequestDto,
  RefreshDto,
  RegisterDto,
} from './dto/auth.dto';
import { IdentityExceptionFilter } from './identity.exception-filter';
import type { UserProfileView } from '../profile/domain/profile.types';

@ApiTags('auth')
@UseFilters(IdentityExceptionFilter)
@Controller('auth')
export class IdentityController {
  constructor(private readonly identity: IdentityFacade) {}

  @Post('register')
  @Throttle({
    default: { limit: AUTH_RATE_LIMIT.limit, ttl: AUTH_RATE_LIMIT.ttl },
  })
  @ApiOperation({
    summary: 'Register a student, parent, teacher, or school admin account',
  })
  @ApiCreatedResponse({ type: AuthTokensResponseDto })
  async register(@Body() body: RegisterDto) {
    const result = await this.identity.register(body);
    return serializeAuth(result);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({
    default: { limit: AUTH_RATE_LIMIT.limit, ttl: AUTH_RATE_LIMIT.ttl },
  })
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiOkResponse({ type: AuthTokensResponseDto })
  async login(@Body() body: LoginDto) {
    const result = await this.identity.login(body);
    return serializeAuth(result);
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rotate refresh token and issue a new access token',
  })
  @ApiOkResponse({ type: AuthTokensResponseDto })
  async refresh(@Body() body: RefreshDto) {
    const result = await this.identity.refresh(body.refreshToken);
    return serializeAuth(result);
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the current refresh session' })
  @ApiOkResponse({ type: OkResponseDto })
  async logout(@Body() body: LogoutDto) {
    return this.identity.logout(body.refreshToken);
  }

  @Post('password/reset')
  @HttpCode(200)
  @Throttle({
    default: { limit: AUTH_RATE_LIMIT.limit, ttl: AUTH_RATE_LIMIT.ttl },
  })
  @ApiOperation({
    summary: 'Request a password reset (MVP: no email sent yet)',
  })
  @ApiOkResponse({ type: OkResponseDto })
  async requestPasswordReset(@Body() body: PasswordResetRequestDto) {
    return this.identity.requestPasswordReset(body.email);
  }
}

function serializeAuth(result: {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: UserProfileView;
}) {
  return {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresAt: result.expiresAt,
    user: {
      ...result.user,
      createdAt: result.user.createdAt.toISOString(),
      updatedAt: result.user.updatedAt.toISOString(),
    },
  };
}
