import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SUBJECT_IDS } from '../domain/subjects';

export class CreateConversationDto {
  @ApiProperty({ example: 'math' })
  @IsString()
  @IsIn([...SUBJECT_IDS])
  subject!: string;

  @ApiPropertyOptional({ example: 'معادله درجه دو رو چطور حل کنم؟' })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  firstMessage?: string;
}

export class SendMessageDto {
  @ApiProperty({ example: 'نمی‌دانم مجهول چیست.' })
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  content!: string;
}
