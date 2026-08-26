import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'student@novis.app' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'novis1234', minLength: 8 })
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
    enum: ['student', 'parent', 'teacher', 'school_admin'],
  })
  @IsIn(['student', 'parent', 'teacher', 'school_admin'])
  role!: 'student' | 'parent' | 'teacher' | 'school_admin';
}

export class LoginDto {
  @ApiProperty({ example: 'student@novis.app' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'novis1234' })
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
  @ApiProperty({ example: 'student@novis.app' })
  @IsEmail()
  email!: string;
}

export class PasswordResetConfirmDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token!: string;

  @ApiProperty({ example: 'novis1234', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}

export class EmailVerifyDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token!: string;
}
