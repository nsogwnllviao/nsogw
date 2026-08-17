import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../../common/auth';
import { AiTutorFacade } from './application/ai-tutor.facade';
import { AiTutorExceptionFilter } from './ai-tutor.exception-filter';
import { CreateConversationDto, SendMessageDto } from './dto/chat.dto';
import {
  ConversationResponseDto,
  ConversationSummaryResponseDto,
  DailyUsageResponseDto,
} from './dto/conversation-response.dto';
import type {
  ConversationRecord,
  ConversationSummaryRecord,
} from './infrastructure/persistence/conversation.repository';

@ApiTags('ai-tutor')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@UseFilters(AiTutorExceptionFilter)
@Controller('conversations')
export class AiTutorController {
  constructor(private readonly tutor: AiTutorFacade) {}

  @Get()
  @ApiOperation({ summary: 'List the current student conversations' })
  @ApiOkResponse({ type: [ConversationSummaryResponseDto] })
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.tutor.list(user);
    return items.map(serializeSummary);
  }

  @Post()
  @ApiOperation({
    summary: 'Start a conversation, optionally with a first question',
  })
  @ApiCreatedResponse({ type: ConversationResponseDto })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateConversationDto,
  ) {
    const conversation = await this.tutor.create(user, body);
    return serializeConversation(conversation);
  }

  @Get('quota')
  @ApiOperation({ summary: 'Get the current student daily AI question quota' })
  @ApiOkResponse({ type: DailyUsageResponseDto })
  async quota(@CurrentUser() user: AuthUser) {
    const usage = await this.tutor.quota(user);
    return {
      date: usage.date,
      used: usage.used,
      limit: usage.limit,
      planCode: usage.planCode ?? 'free',
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a conversation thread' })
  @ApiOkResponse({ type: ConversationResponseDto })
  async getOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const conversation = await this.tutor.getById(user, id);
    return serializeConversation(conversation);
  }

  @Post(':id/messages')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Send a student message and receive the tutor reply',
  })
  @ApiOkResponse({ type: ConversationResponseDto })
  async send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SendMessageDto,
  ) {
    const conversation = await this.tutor.send(user, id, body.content);
    return serializeConversation(conversation);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a conversation' })
  @ApiNoContentResponse()
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.tutor.remove(user, id);
  }
}

function serializeConversation(conversation: ConversationRecord) {
  return {
    id: conversation.id,
    userId: conversation.studentId,
    subject: conversation.subject,
    title: conversation.title,
    messages: conversation.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
    })),
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
  };
}

function serializeSummary(item: ConversationSummaryRecord) {
  return {
    id: item.id,
    subject: item.subject,
    title: item.title,
    preview: item.preview,
    updatedAt: item.updatedAt.toISOString(),
    messageCount: item.messageCount,
  };
}
