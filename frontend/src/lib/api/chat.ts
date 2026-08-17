import {
  api,
  getApiErrorCode,
  getApiErrorMessage,
} from "@/lib/api/client";
import { readSession } from "@/lib/auth/storage";
import {
  ChatError,
  type ChatErrorCode,
  type Conversation,
  type ConversationSummary,
  type CreateConversationInput,
  type DailyUsage,
  type SendMessageInput,
} from "@/lib/chat/types";

const CHAT_TIMEOUT_MS = 90_000;

const CHAT_ERROR_CODES: ChatErrorCode[] = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION",
  "DAILY_LIMIT",
  "EMPTY",
  "LLM_UNAVAILABLE",
];

function isChatErrorCode(value: string | undefined): value is ChatErrorCode {
  return Boolean(value && CHAT_ERROR_CODES.includes(value as ChatErrorCode));
}

function requireSession() {
  const session = readSession();
  if (!session) {
    throw new ChatError("UNAUTHORIZED", "لطفاً دوباره وارد شوید.");
  }
  return session;
}

function toChatError(error: unknown, fallback: string): ChatError {
  if (error instanceof ChatError) return error;
  const code = getApiErrorCode(error);
  const message = getApiErrorMessage(error) ?? fallback;
  return new ChatError(isChatErrorCode(code) ? code : "VALIDATION", message);
}

export async function listConversations(): Promise<ConversationSummary[]> {
  requireSession();
  try {
    const { data } = await api.get<ConversationSummary[]>("/conversations");
    return data;
  } catch (error) {
    throw toChatError(error, "بارگذاری تاریخچه ناموفق بود.");
  }
}

export async function getConversation(
  conversationId: string,
): Promise<Conversation> {
  requireSession();
  try {
    const { data } = await api.get<Conversation>(
      `/conversations/${conversationId}`,
    );
    return data;
  } catch (error) {
    throw toChatError(error, "گفتگو پیدا نشد.");
  }
}

export async function getDailyUsage(): Promise<DailyUsage> {
  requireSession();
  try {
    const { data } = await api.get<DailyUsage>("/conversations/quota");
    return {
      date: data.date,
      used: data.used,
      limit: data.limit,
      planCode: data.planCode ?? "free",
    };
  } catch (error) {
    throw toChatError(error, "دریافت سهمیه روزانه ناموفق بود.");
  }
}

export async function createConversation(
  input: CreateConversationInput,
): Promise<Conversation> {
  requireSession();
  try {
    const { data } = await api.post<Conversation>(
      "/conversations",
      {
        subject: input.subject,
        firstMessage: input.firstMessage,
      },
      { timeout: CHAT_TIMEOUT_MS },
    );
    return data;
  } catch (error) {
    throw toChatError(error, "شروع گفتگو ناموفق بود.");
  }
}

export async function sendMessage(
  input: SendMessageInput,
): Promise<Conversation> {
  requireSession();
  try {
    const { data } = await api.post<Conversation>(
      `/conversations/${input.conversationId}/messages`,
      { content: input.content },
      { timeout: CHAT_TIMEOUT_MS },
    );
    return data;
  } catch (error) {
    throw toChatError(error, "ارسال پیام ناموفق بود.");
  }
}

export async function deleteConversation(
  conversationId: string,
): Promise<void> {
  requireSession();
  try {
    await api.delete(`/conversations/${conversationId}`);
  } catch (error) {
    throw toChatError(error, "حذف گفتگو ناموفق بود.");
  }
}
