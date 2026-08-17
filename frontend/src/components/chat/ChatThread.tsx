"use client";

import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import type { ChatMessage } from "@/lib/chat/types";

type ChatThreadProps = {
  messages: ChatMessage[];
  pending: boolean;
  streamingText: string | null;
  title: string;
  subjectLabel: string;
  ocrNotice?: string | null;
};

export function ChatThread({
  messages,
  pending,
  streamingText,
  title,
  subjectLabel,
  ocrNotice,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending, streamingText]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border/70 bg-surface/70 px-4 py-3 backdrop-blur-sm sm:px-6">
        <p className="text-xs font-semibold text-primary-deep">{subjectLabel}</p>
        <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-xl">
          {title}
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <ul className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.map((message) => {
            if (message.role === "system") return null;
            const isUser = message.role === "user";
            return (
              <li
                key={message.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[min(100%,36rem)] rounded-2xl px-4 py-3 text-sm leading-7 sm:text-[0.95rem] ${
                    isUser
                      ? "rounded-ee-md bg-primary text-on-primary shadow-[0_10px_28px_rgba(13,148,136,0.28)]"
                      : "rounded-es-md border border-border/80 bg-surface text-foreground shadow-[0_8px_24px_rgba(5,47,46,0.06)]"
                  }`}
                >
                  {!isUser ? (
                    <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-primary-deep">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden />
                      معلم هوشمند
                    </div>
                  ) : null}
                  {message.attachments?.map((attachment) =>
                    attachment.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={attachment.id}
                        src={attachment.signedUrl}
                        alt="عکس تکلیف"
                        className="mb-2 max-h-56 w-full rounded-xl object-contain"
                      />
                    ) : null,
                  )}
                  {message.content ? (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  ) : null}
                </div>
              </li>
            );
          })}

          {ocrNotice ? (
            <li className="flex justify-start">
              <p className="text-xs text-muted-fg">{ocrNotice}</p>
            </li>
          ) : null}

          {pending && streamingText ? (
            <li className="flex justify-start">
              <div className="max-w-[min(100%,36rem)] rounded-2xl rounded-es-md border border-border/80 bg-surface px-4 py-3 text-sm leading-7 shadow-[0_8px_24px_rgba(5,47,46,0.06)]">
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-primary-deep">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  معلم هوشمند
                </div>
                <p className="whitespace-pre-wrap">{streamingText}</p>
              </div>
            </li>
          ) : null}

          {pending && !streamingText ? (
            <li className="flex justify-start">
              <div
                className="rounded-2xl rounded-es-md border border-border/80 bg-surface px-4 py-3 shadow-[0_8px_24px_rgba(5,47,46,0.06)]"
                role="status"
                aria-label="در حال نوشتن پاسخ"
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
                </div>
              </div>
            </li>
          ) : null}
        </ul>
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
