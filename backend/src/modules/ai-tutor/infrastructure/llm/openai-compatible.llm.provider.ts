import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiTutorDomainError } from '../../domain/ai-tutor.errors';
import type {
  LlmCompletionInput,
  LlmProvider,
  LlmStreamOptions,
} from './llm.provider';

type OpenAiChatResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
    delta?: {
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
    const chunks: string[] = [];
    for await (const token of this.stream(input)) {
      chunks.push(token);
    }
    const content = chunks.join('').trim();
    if (!content) {
      throw new AiTutorDomainError(
        'LLM_UNAVAILABLE',
        'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
      );
    }
    return content;
  }

  async *stream(
    input: LlmCompletionInput,
    options?: LlmStreamOptions,
  ): AsyncIterable<string> {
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
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = options?.signal
      ? AbortSignal.any([timeout, options.signal])
      : timeout;

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          stream: true,
          messages: input.messages,
        }),
        signal,
      });
    } catch (error) {
      if (options?.signal?.aborted) return;
      this.logger.warn(
        `LLM request failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw new AiTutorDomainError(
        'LLM_UNAVAILABLE',
        'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
      );
    }

    if (!response.ok || !response.body) {
      const payload = (await response.json().catch(() => null)) as
        | OpenAiChatResponse
        | null;
      this.logger.warn(
        `LLM HTTP ${response.status}: ${payload?.error?.message ?? 'unknown'}`,
      );
      throw new AiTutorDomainError(
        'LLM_UNAVAILABLE',
        'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        if (options?.signal?.aborted) return;
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n');
        buffer = parts.pop() ?? '';
        for (const line of parts) {
          const token = this.tokenFromSseLine(line);
          if (token) yield token;
        }
      }
      const tail = this.tokenFromSseLine(buffer);
      if (tail) yield tail;
    } catch (error) {
      if (options?.signal?.aborted) return;
      if (error instanceof AiTutorDomainError) throw error;
      this.logger.warn(
        `LLM stream failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw new AiTutorDomainError(
        'LLM_UNAVAILABLE',
        'دریافت پاسخ از معلم هوشمند ناموفق بود. لطفاً دوباره تلاش کنید.',
      );
    } finally {
      reader.releaseLock();
    }
  }

  private tokenFromSseLine(line: string): string | null {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return null;
    const data = trimmed.slice(5).trim();
    if (!data || data === '[DONE]') return null;
    try {
      const payload = JSON.parse(data) as OpenAiChatResponse;
      return this.extractDelta(payload);
    } catch {
      return null;
    }
  }

  private extractDelta(payload: OpenAiChatResponse): string | null {
    const raw = payload.choices?.[0]?.delta?.content;
    if (typeof raw === 'string') {
      return raw.length > 0 ? raw : null;
    }
    if (Array.isArray(raw)) {
      const text = raw
        .map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('');
      return text.length > 0 ? text : null;
    }
    return null;
  }
}
