import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'student@nowvis.app' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'nowvis1234', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ example: 'آوا محمدی' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({
    enum: ['student'],
    example: 'student',
    description: 'Student-only registration',
  })
  @IsIn(['student'])
  role!: 'student';

  @ApiProperty({
    example: true,
    description: 'Must be true; account creation records terms acceptance',
  })
  @IsBoolean()
  acceptedTerms!: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Required for student role: parent is informed / consents',
  })
  @IsOptional()
  @IsBoolean()
  parentalConsent?: boolean;
}

export class LoginDto {
  @ApiProperty({ example: 'student@nowvis.app' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'nowvis1234' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  refreshToken!: string;
}

export class LogoutDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(10)
  refreshToken?: string;
}

export class PasswordResetRequestDto {
  @ApiProperty({ example: 'student@nowvis.app' })
  @IsEmail()
  email!: string;
}

export class PasswordResetConfirmDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token!: string;

  @ApiProperty({ example: 'nowvis1234', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}

/**
 * Phone OTP (WS2). Phone/code are intentionally loose here: the facade
 * normalizes Persian/Arabic digits to Latin and then validates format,
 * answering malformed input with the VALIDATION domain error shape.
 * The 6-char limit is enforced after normalization in the facade.
 */
export class PhoneOtpRequestDto {
  @ApiProperty({ example: '09120000001' })
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  phone!: string;
}

export class PhoneOtpVerifyDto {
  @ApiProperty({ example: '09120000001' })
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  phone!: string;

  @ApiProperty({
    example: '123456',
    description:
      '6-digit code; Persian/Arabic digits are accepted and normalized',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  code!: string;
}

export class EmailVerifyDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token!: string;
}
