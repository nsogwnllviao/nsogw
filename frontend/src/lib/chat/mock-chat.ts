import { readSession } from "@/lib/auth/storage";
import { SUBJECTS, type SubjectId } from "@/lib/auth/types";
import {
  readConversations,
  readUsageStore,
  writeConversations,
  writeUsageStore,
} from "./storage";
import {
  ChatError,
  FREE_DAILY_QUESTION_LIMIT,
  type ChatMessage,
  type Conversation,
  type ConversationSummary,
  type CreateConversationInput,
  type DailyUsage,
  type SendMessageInput,
} from "./types";

function delay(ms = 520) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createId(prefix: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now()}${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${random}`;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function requireUserId() {
  const session = readSession();
  if (!session) {
    throw new ChatError("UNAUTHORIZED", "لطفاً دوباره وارد شوید.");
  }
  return session.user.id;
}

function subjectLabel(subject: SubjectId) {
  return SUBJECTS.find((item) => item.id === subject)?.label ?? "درس";
}

function titleFromMessage(content: string, subject: SubjectId) {
  const trimmed = content.trim().replace(/\s+/g, " ");
  if (!trimmed) return `گفتگوی ${subjectLabel(subject)}`;
  return trimmed.length > 42 ? `${trimmed.slice(0, 42)}…` : trimmed;
}

function previewFromMessages(messages: ChatMessage[]) {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (lastUser) return lastUser.content;
  const last = messages[messages.length - 1];
  return last?.content ?? "";
}

function toSummary(conversation: Conversation): ConversationSummary {
  return {
    id: conversation.id,
    subject: conversation.subject,
    title: conversation.title,
    preview: previewFromMessages(conversation.messages),
    updatedAt: conversation.updatedAt,
    messageCount: conversation.messages.filter((m) => m.role !== "system").length,
  };
}

function welcomeMessage(subject: SubjectId): ChatMessage {
  const label = subjectLabel(subject);
  return {
    id: createId("msg"),
    role: "assistant",
    createdAt: new Date().toISOString(),
    content: `سلام! من معلم هوشمند Novis هستم. امروز روی درس ${label} کار می‌کنیم (پوشش پایه‌های اول تا دوازدهم).\n\nسوالت را بپرس؛ من قدم‌به‌قدم راهنمایی می‌کنم تا خودت به جواب برسی — نه اینکه جواب را یک‌جا بدهم.`,
  };
}

function buildSocraticReply(subject: SubjectId, question: string): string {
  const label = subjectLabel(subject);
  const q = question.trim();
  const lower = q.toLowerCase();

  const topicHint = (() => {
    if (/معادله|درجه|جذر|نسبت|مساحت|محیط|کسری|عدد/.test(q)) {
      return "اول داده‌های مسئله را جدا کن و بگو دقیقاً چه چیزی مجهول است.";
    }
    if (/نیوتن|نیرو|انرژی|مدار|جریان|ولتاژ|سرعت/.test(q)) {
      return "بگو کدام کمیت معلوم است و کدام را می‌خواهی پیدا کنی.";
    }
    if (/پیوند|عنصر|جدول|واکنش|مولکول|اتم/.test(q)) {
      return "از تعریف پایه شروع کنیم: این مفهوم در کتاب درسی با چه جمله‌ای معرفی شده؟";
    }
    if (/شعر|آرایه|معنی|خلاصه|نثر|فعل|اسم/.test(q)) {
      return "اول متن یا مثال کوتاهی که در کتاب دیدی را بگو تا همان را باز کنیم.";
    }
    if (/tense|grammar|write|paragraph|present|past|between|among/.test(lower)) {
      return "یک جمله نمونه بنویس تا با هم ساختار درست را پیدا کنیم.";
    }
    return "بگو تا این‌جا چه چیزی را فهمیدی و کجا گیر کردی.";
  })();

  return [
    `سوال خوبی دربارهٔ ${label} پرسیدی.`,
    "",
    `قبل از رفتن سراغ پاسخ نهایی، یک قدم کوچک برمی‌داریم:`,
    `«${topicHint}»`,
    "",
    "اگر بخواهی، می‌توانم سه راهنمایی کوتاه هم بدهم — یا اول خودت یک حدس بزن تا با هم بررسی کنیم.",
  ].join("\n");
}

const DEMO_SEED: Conversation[] = [
  {
    id: "demo-conv-math",
    userId: "demo-student",
    subject: "math",
    title: "معادله درجه دو",
    createdAt: "2026-08-02T09:10:00.000Z",
    updatedAt: "2026-08-02T09:14:00.000Z",
    messages: [
      {
        id: "demo-m1",
        role: "assistant",
        createdAt: "2026-08-02T09:10:00.000Z",
        content:
          "سلام! من معلم هوشمند Novis هستم. امروز روی درس ریاضی کار می‌کنیم.\n\nسوالت را بپرس؛ من قدم‌به‌قدم راهنمایی می‌کنم تا خودت به جواب برسی — نه اینکه جواب را یک‌جا بدهم.",
      },
      {
        id: "demo-m2",
        role: "user",
        createdAt: "2026-08-02T09:12:00.000Z",
        content: "معادله درجه دو رو چطور حل کنم؟",
      },
      {
        id: "demo-m3",
        role: "assistant",
        createdAt: "2026-08-02T09:14:00.000Z",
        content:
          "سوال خوبی دربارهٔ ریاضی پرسیدی.\n\nقبل از رفتن سراغ پاسخ نهایی، یک قدم کوچک برمی‌داریم:\n«اول داده‌های مسئله را جدا کن و بگو دقیقاً چه چیزی مجهول است.»\n\nاگر بخواهی، می‌توانم سه راهنمایی کوتاه هم بدهم — یا اول خودت یک حدس بزن تا با هم بررسی کنیم.",
      },
    ],
  },
  {
    id: "demo-conv-science",
    userId: "demo-student",
    subject: "science",
    title: "فتوسنتز",
    createdAt: "2026-08-01T16:00:00.000Z",
    updatedAt: "2026-08-01T16:05:00.000Z",
    messages: [
      {
        id: "demo-s1",
        role: "assistant",
        createdAt: "2026-08-01T16:00:00.000Z",
        content:
          "سلام! من معلم هوشمند Novis هستم. امروز روی درس علوم کار می‌کنیم.\n\nسوالت را بپرس؛ من قدم‌به‌قدم راهنمایی می‌کنم تا خودت به جواب برسی — نه اینکه جواب را یک‌جا بدهم.",
      },
      {
        id: "demo-s2",
        role: "user",
        createdAt: "2026-08-01T16:03:00.000Z",
        content: "فتوسنتز دقیقاً چه مراحلی دارد؟",
      },
      {
        id: "demo-s3",
        role: "assistant",
        createdAt: "2026-08-01T16:05:00.000Z",
        content:
          "سوال خوبی دربارهٔ علوم پرسیدی.\n\nقبل از رفتن سراغ پاسخ نهایی، یک قدم کوچک برمی‌داریم:\n«بگو تا این‌جا چه چیزی را فهمیدی و کجا گیر کردی.»\n\nاگر بخواهی، می‌توانم سه راهنمایی کوتاه هم بدهم — یا اول خودت یک حدس بزن تا با هم بررسی کنیم.",
      },
    ],
  },
];

let seeded = false;

function ensureSeed() {
  if (seeded) return;
  seeded = true;
  const existing = readConversations();
  if (existing.length > 0) return;
  writeConversations(DEMO_SEED);
}

function getUsageForUser(userId: string): DailyUsage {
  const store = readUsageStore();
  const today = todayKey();
  const current = store[userId];
  if (current && current.date === today) return current;
  return { date: today, used: 0, limit: FREE_DAILY_QUESTION_LIMIT };
}

function bumpUsage(userId: string): DailyUsage {
  const next = getUsageForUser(userId);
  if (next.used >= next.limit) {
    throw new ChatError(
      "DAILY_LIMIT",
      `سهمیه رایگان امروز تمام شد (${next.limit} سوال). فردا دوباره تلاش کنید.`,
    );
  }
  const updated: DailyUsage = { ...next, used: next.used + 1 };
  const store = readUsageStore();
  store[userId] = updated;
  writeUsageStore(store);
  return updated;
}

/** Mock chat API — swap this module for real AI backend calls later. */
export async function listConversations(): Promise<ConversationSummary[]> {
  await delay(180);
  ensureSeed();
  const userId = requireUserId();
  return readConversations()
    .filter((c) => c.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(toSummary);
}

export async function getConversation(conversationId: string): Promise<Conversation> {
  await delay(160);
  ensureSeed();
  const userId = requireUserId();
  const conversation = readConversations().find(
    (c) => c.id === conversationId && c.userId === userId,
  );
  if (!conversation) {
    throw new ChatError("NOT_FOUND", "گفتگو پیدا نشد.");
  }
  return conversation;
}

export async function getDailyUsage(): Promise<DailyUsage> {
  await delay(80);
  const userId = requireUserId();
  return getUsageForUser(userId);
}

export async function createConversation(
  input: CreateConversationInput,
): Promise<Conversation> {
  await delay(280);
  ensureSeed();
  const userId = requireUserId();

  if (!SUBJECTS.some((s) => s.id === input.subject)) {
    throw new ChatError("VALIDATION", "درس معتبر انتخاب کنید.");
  }

  const now = new Date().toISOString();
  const messages: ChatMessage[] = [welcomeMessage(input.subject)];
  let title = `گفتگوی ${subjectLabel(input.subject)}`;

  const first = input.firstMessage?.trim();
  if (first) {
    bumpUsage(userId);
    messages.push({
      id: createId("msg"),
      role: "user",
      content: first,
      createdAt: new Date().toISOString(),
    });
    await delay(640);
    messages.push({
      id: createId("msg"),
      role: "assistant",
      content: buildSocraticReply(input.subject, first),
      createdAt: new Date().toISOString(),
    });
    title = titleFromMessage(first, input.subject);
  }

  const conversation: Conversation = {
    id: createId("conv"),
    userId,
    subject: input.subject,
    title,
    messages,
    createdAt: now,
    updatedAt: new Date().toISOString(),
  };

  const all = readConversations();
  writeConversations([conversation, ...all]);
  return conversation;
}

export async function sendMessage(input: SendMessageInput): Promise<Conversation> {
  await delay(220);
  ensureSeed();
  const userId = requireUserId();
  const content = input.content.trim();

  if (!content) {
    throw new ChatError("EMPTY", "پیام خالی ارسال نکنید.");
  }

  const all = readConversations();
  const index = all.findIndex((c) => c.id === input.conversationId && c.userId === userId);
  if (index === -1) {
    throw new ChatError("NOT_FOUND", "گفتگو پیدا نشد.");
  }

  bumpUsage(userId);

  const conversation = all[index];
  const userMessage: ChatMessage = {
    id: createId("msg"),
    role: "user",
    content,
    createdAt: new Date().toISOString(),
  };

  const withUser: Conversation = {
    ...conversation,
    title:
      conversation.messages.filter((m) => m.role === "user").length === 0
        ? titleFromMessage(content, conversation.subject)
        : conversation.title,
    messages: [...conversation.messages, userMessage],
    updatedAt: new Date().toISOString(),
  };

  all[index] = withUser;
  writeConversations(all);

  await delay(720);

  const assistantMessage: ChatMessage = {
    id: createId("msg"),
    role: "assistant",
    content: buildSocraticReply(conversation.subject, content),
    createdAt: new Date().toISOString(),
  };

  const withAssistant: Conversation = {
    ...withUser,
    messages: [...withUser.messages, assistantMessage],
    updatedAt: new Date().toISOString(),
  };

  const latest = readConversations();
  const latestIndex = latest.findIndex((c) => c.id === withAssistant.id);
  if (latestIndex !== -1) {
    latest[latestIndex] = withAssistant;
    writeConversations(latest);
  }

  return withAssistant;
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await delay(200);
  ensureSeed();
  const userId = requireUserId();
  const all = readConversations();
  const next = all.filter((c) => !(c.id === conversationId && c.userId === userId));
  if (next.length === all.length) {
    throw new ChatError("NOT_FOUND", "گفتگو پیدا نشد.");
  }
  writeConversations(next);
}
