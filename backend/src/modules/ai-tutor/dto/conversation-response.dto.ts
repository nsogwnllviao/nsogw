import { ApiProperty } from '@nestjs/swagger';

export class ChatMessageResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ['user', 'assistant', 'system'] })
  role!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty()
  createdAt!: string;
}

export class ConversationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  subject!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: [ChatMessageResponseDto] })
  messages!: ChatMessageResponseDto[];

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class ConversationSummaryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  subject!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  preview!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty()
  messageCount!: number;
}

export class DailyUsageResponseDto {
  @ApiProperty({ example: '2026-08-15' })
  date!: string;

  @ApiProperty()
  used!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty({ example: 'free' })
  planCode!: string;
}
