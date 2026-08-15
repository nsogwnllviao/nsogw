import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiTutorDomainError } from '../../domain/ai-tutor.errors';
import type { LlmCompletionInput, LlmProvider } from './llm.provider';

type OpenAiChatResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  error?: { message?: string };
};

@Injectable()
export class OpenAiCompatibleLlmProvider implements LlmProvider {
  private readonly logger = new Logger(OpenAiCompatibleLlmProvider.name);

  constructor(private readonly config: ConfigService) {}

  async complete(input: LlmCompletionInput): Promise<string> {
    const apiKey = (this.config.get<string>('app.llm.apiKey') ?? '').trim();
    if (!apiKey) {
      throw new AiTutorDomainError(
        'LLM_UNAVAILABLE',
        'سرویس معلم هوشمند پیکربندی نشده است. لطفاً بعداً تلاش کنید.',
      );
    }

    const baseUrl = (
      this.config.get<string>('app.llm.baseUrl') ?? 'https://api.openai.com/v1'
    ).replace(/\/+$/, '');
    const model = this.config.get<string>('app.llm.model') ?? 'gpt-4o-mini';
    const timeoutMs = this.config.get<number>('app.llm.timeoutMs') ?? 60_000;

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          messages: input.messages,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const payload = (await response
        .json()
        .catch(() => null)) as OpenAiChatResponse | null;

      if (!response.ok) {
        this.logger.warn(
          `LLM HTTP ${response.status}: ${payload?.error?.message ?? 'unknown'}`,
        );
        throw new AiTutorDomainError(
          'LLM_UNAVAILABLE',
          'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
        );
      }

      const content = this.extractContent(payload);
      if (!content) {
        throw new AiTutorDomainError(
          'LLM_UNAVAILABLE',
          'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
        );
      }
      return content;
    } catch (error) {
      if (error instanceof AiTutorDomainError) throw error;
      this.logger.warn(
        `LLM request failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw new AiTutorDomainError(
        'LLM_UNAVAILABLE',
        'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
      );
    }
  }

  private extractContent(payload: OpenAiChatResponse | null): string | null {
    const raw = payload?.choices?.[0]?.message?.content;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      return trimmed.length > 0 ? trimmed : null;
    }
    if (Array.isArray(raw)) {
      const text = raw
        .map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('')
        .trim();
      return text.length > 0 ? text : null;
    }
    return null;
  }
}
