"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { History } from "lucide-react";
import { SUBJECTS, getSubjectsForGrade, type SubjectId } from "@/lib/auth/types";
import { useAuth } from "@/contexts/auth-context";
import {
  createConversation,
  deleteConversation,
  getConversation,
  getDailyUsage,
  listConversations,
  sendMessageStream,
  uploadAttachment,
} from "@/lib/api/chat";
import {
  ChatError,
  type ChatErrorCode,
  type Conversation,
  type ConversationSummary,
  type DailyUsage,
} from "@/lib/chat/types";
import { ChatComposer, type ChatComposerPayload } from "./ChatComposer";
import { ChatQuotaBanner } from "./ChatQuotaBanner";
import { ChatSidebar } from "./ChatSidebar";
import { ChatThread } from "./ChatThread";
import { NewChatPanel } from "./NewChatPanel";

type ChatWorkspaceProps = {
  conversationId?: string;
};

function isSubjectId(value: string | null): value is SubjectId {
  return Boolean(value && SUBJECTS.some((item) => item.id === value));
}

export function ChatWorkspace({ conversationId }: ChatWorkspaceProps) {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [subject, setSubject] = useState<SubjectId>("math");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [usage, setUsage] = useState<DailyUsage | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [pending, setPending] = useState(false);
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<ChatErrorCode | null>(null);

  const chatSubjects = useMemo((): SubjectId[] => {
    if (user?.profile.subjects.length) return user.profile.subjects;
    if (user?.profile.grade) {
      return getSubjectsForGrade(user.profile.grade, user.profile.track);
    }
    return SUBJECTS.slice(0, 8).map((item) => item.id);
  }, [user]);

  const refreshMeta = useCallback(async () => {
    const [nextList, nextUsage] = await Promise.all([listConversations(), getDailyUsage()]);
    setSummaries(nextList);
    setUsage(nextUsage);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadingList(true);
        await refreshMeta();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ChatError ? err.message : "بارگذاری تاریخچه ناموفق بود.");
          setErrorCode(err instanceof ChatError ? err.code : null);
        }
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshMeta]);

  useEffect(() => {
    const fromQuery = searchParams.get("subject");
    if (isSubjectId(fromQuery)) {
      setSubject(fromQuery);
    } else if (user?.profile.subjects[0]) {
      setSubject(user.profile.subjects[0]);
    }

    const prompt = searchParams.get("prompt");
    if (prompt) setDraftPrompt(prompt);
  }, [user, searchParams]);

  useEffect(() => {
    if (!conversationId) {
      setConversation(null);
      setLoadingThread(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setLoadingThread(true);
        setError(null);
        setErrorCode(null);
        const next = await getConversation(conversationId);
        if (!cancelled) setConversation(next);
      } catch (err) {
        if (!cancelled) {
          setConversation(null);
          setError(err instanceof ChatError ? err.message : "گفتگو پیدا نشد.");
          setErrorCode(err instanceof ChatError ? err.code : null);
          router.replace("/chat");
        }
      } finally {
        if (!cancelled) setLoadingThread(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [conversationId, router]);

  const limitReached = Boolean(usage && usage.used >= usage.limit);

  async function sendTurn(
    conversationId: string,
    content: string,
    file: File | null,
  ): Promise<Conversation> {
    let attachmentIds: string[] | undefined;
    if (file) {
      const uploaded = await uploadAttachment(conversationId, file);
      attachmentIds = [uploaded.id];
    }

    setStreamingText("");
    return sendMessageStream(
      { conversationId, content, attachmentIds },
      {
        onOcr: (status, message) => {
          if (status === "failed") setOcrNotice(message);
        },
        onToken: (text) => {
          setStreamingText((current) => `${current ?? ""}${text}`);
        },
      },
    );
  }

  async function handleStart(payload: ChatComposerPayload) {
    setError(null);
    setErrorCode(null);
    setOcrNotice(null);
    setPending(true);
    setStreamingText(null);
    try {
      if (!payload.file) {
        const created = await createConversation({
          subject,
          firstMessage: payload.content,
        });
        await refreshMeta();
        setConversation(created);
        setSidebarOpen(false);
        router.push(`/chat/${created.id}`);
        return;
      }

      const created = await createConversation({ subject });
      const updated = await sendTurn(
        created.id,
        payload.content,
        payload.file,
      );
      await refreshMeta();
      setConversation(updated);
      setSidebarOpen(false);
      router.push(`/chat/${created.id}`);
    } catch (err) {
      if (err instanceof ChatError) {
        setError(err.message);
        setErrorCode(err.code);
        if (err.code === "DAILY_LIMIT") await refreshMeta();
      } else {
        setError("شروع گفتگو ناموفق بود.");
      }
    } finally {
      setPending(false);
      setStreamingText(null);
    }
  }

  async function handleSend(payload: ChatComposerPayload) {
    if (!conversation) return;
    setError(null);
    setErrorCode(null);
    setOcrNotice(null);
    setPending(true);

    const optimisticUser = {
      id: `temp_${Date.now()}`,
      role: "user" as const,
      content: payload.content,
      createdAt: new Date().toISOString(),
      attachments: payload.file
        ? [
            {
              id: "local",
              mime: payload.file.type,
              sizeBytes: payload.file.size,
              signedUrl: URL.createObjectURL(payload.file),
              ocrStatus: "pending" as const,
            },
          ]
        : [],
    };
    setConversation({
      ...conversation,
      messages: [...conversation.messages, optimisticUser],
    });

    try {
      const updated = await sendTurn(
        conversation.id,
        payload.content,
        payload.file,
      );
      setConversation(updated);
      await refreshMeta();
    } catch (err) {
      setConversation(conversation);
      if (err instanceof ChatError) {
        setError(err.message);
        setErrorCode(err.code);
        if (err.code === "DAILY_LIMIT") await refreshMeta();
      } else {
        setError("ارسال پیام ناموفق بود.");
      }
    } finally {
      setPending(false);
      setStreamingText(null);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setErrorCode(null);
    try {
      await deleteConversation(id);
      await refreshMeta();
      if (conversationId === id) {
        setConversation(null);
        router.push("/chat");
      }
    } catch (err) {
      setError(err instanceof ChatError ? err.message : "حذف گفتگو ناموفق بود.");
      setErrorCode(err instanceof ChatError ? err.code : null);
    }
  }

  const subjectLabel =
    SUBJECTS.find((s) => s.id === conversation?.subject)?.label ?? "درس";

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-surface/80 px-4 py-2.5 lg:hidden">
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold"
            onClick={() => setSidebarOpen(true)}
          >
            <History className="h-4 w-4 text-primary-deep" aria-hidden />
            تاریخچه
          </button>
          <p className="text-xs text-muted-fg">
            {loadingList ? "…" : `${summaries.length} گفتگو`}
          </p>
        </div>

        {error || limitReached ? (
          <ChatQuotaBanner usage={usage} error={error} errorCode={errorCode} />
        ) : null}

        {conversationId && loadingThread ? (
          <div className="flex flex-1 items-center justify-center">
            <div
              className="h-10 w-10 animate-spin rounded-full border-2 border-soft border-t-primary"
              role="status"
              aria-label="در حال بارگذاری گفتگو"
            />
          </div>
        ) : conversation ? (
          <>
            <ChatThread
              messages={conversation.messages}
              pending={pending}
              streamingText={streamingText}
              ocrNotice={ocrNotice}
              title={conversation.title}
              subjectLabel={subjectLabel}
            />
            <ChatComposer
              pending={pending}
              disabled={limitReached}
              onSend={handleSend}
            />
          </>
        ) : (
          <NewChatPanel
            subject={subject}
            subjects={chatSubjects}
            onSubjectChange={setSubject}
            pending={pending}
            disabled={limitReached}
            draftPrompt={draftPrompt}
            onStart={handleStart}
          />
        )}
      </div>

      <ChatSidebar
        items={summaries}
        activeId={conversationId ?? null}
        usage={usage}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelect={(id) => {
          setSidebarOpen(false);
          router.push(`/chat/${id}`);
        }}
        onNew={() => {
          setSidebarOpen(false);
          setConversation(null);
          setError(null);
          setErrorCode(null);
          router.push("/chat");
        }}
        onDelete={(id) => void handleDelete(id)}
      />
    </div>
  );
}
