export type LlmChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type LlmCompletionInput = {
  messages: LlmChatMessage[];
};

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');

export interface LlmProvider {
  complete(input: LlmCompletionInput): Promise<string>;
}
