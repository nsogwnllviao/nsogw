export type LlmChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type LlmCompletionInput = {
  messages: LlmChatMessage[];
};

export type LlmStreamOptions = {
  signal?: AbortSignal;
};

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');

export interface LlmProvider {
  complete(input: LlmCompletionInput): Promise<string>;
  stream(
    input: LlmCompletionInput,
    options?: LlmStreamOptions,
  ): AsyncIterable<string>;
}
