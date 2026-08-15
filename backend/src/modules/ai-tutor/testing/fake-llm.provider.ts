import { AiTutorDomainError } from '../domain/ai-tutor.errors';
import type {
  LlmCompletionInput,
  LlmProvider,
} from '../infrastructure/llm/llm.provider';

export class FakeLlmProvider implements LlmProvider {
  replies: string[] = ['پاسخ آزمایشی سقراطی'];
  failWith: Error | null = null;
  calls: LlmCompletionInput[] = [];

  complete(input: LlmCompletionInput): Promise<string> {
    this.calls.push(input);
    if (this.failWith) return Promise.reject(this.failWith);
    return Promise.resolve(this.replies.shift() ?? 'پاسخ آزمایشی سقراطی');
  }
}

export function unavailableLlmError(): AiTutorDomainError {
  return new AiTutorDomainError(
    'LLM_UNAVAILABLE',
    'سرویس معلم هوشمند پیکربندی نشده است. لطفاً بعداً تلاش کنید.',
  );
}
