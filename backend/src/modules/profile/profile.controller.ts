import {
  Body,
  Controller,
  Get,
  Patch,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../../common/auth';
import { ProfileFacade } from './application/profile.facade';
import type { ChildSummary, UserProfileView } from './domain/profile.types';
import {
  ChildSummaryResponseDto,
  ProfileResponseDto,
} from './dto/profile-response.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileExceptionFilter } from './profile.exception-filter';

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@UseFilters(ProfileExceptionFilter)
@Controller('me')
export class ProfileController {
  constructor(private readonly profiles: ProfileFacade) {}

  @Get()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiOkResponse({ type: ProfileResponseDto })
  async getMe(@CurrentUser() user: AuthUser) {
    const profile = await this.profiles.getProfile(user);
    return serializeProfile(profile);
  }

  @Patch()
  @ApiOperation({
    summary: 'Update current user profile / complete onboarding',
  })
  @ApiOkResponse({ type: ProfileResponseDto })
  async patchMe(@CurrentUser() user: AuthUser, @Body() body: UpdateProfileDto) {
    const profile = await this.profiles.updateProfile(user, body);
    return serializeProfile(profile);
  }

  @Get('children')
  @ApiOperation({ summary: 'List linked children (parents only)' })
  @ApiOkResponse({ type: [ChildSummaryResponseDto] })
  async getChildren(@CurrentUser() user: AuthUser) {
    const children = await this.profiles.listChildren(user);
    return children.map(serializeChild);
  }
}

function serializeProfile(profile: UserProfileView) {
  return {
    ...profile,
    emailVerifiedAt: profile.emailVerifiedAt?.toISOString() ?? null,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

function serializeChild(child: ChildSummary) {
  return {
    ...child,
    verifiedAt: child.verifiedAt?.toISOString() ?? null,
    linkedAt: child.linkedAt.toISOString(),
  };
}
