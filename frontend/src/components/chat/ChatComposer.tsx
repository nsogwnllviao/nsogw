"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { SendHorizontal } from "lucide-react";

type ChatComposerProps = {
  disabled?: boolean;
  pending?: boolean;
  placeholder?: string;
  initialValue?: string;
  onSend: (content: string) => Promise<void> | void;
};

export function ChatComposer({
  disabled,
  pending,
  placeholder = "سوال درسی‌ات را بنویس…",
  initialValue = "",
  onSend,
}: ChatComposerProps) {
  const [value, setValue] = useState(initialValue);

  async function submit() {
    const content = value.trim();
    if (!content || disabled || pending) return;
    setValue("");
    await onSend(content);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-border/70 bg-surface/90 px-4 py-3 backdrop-blur-md sm:px-6"
    >
      <div className="mx-auto flex max-w-3xl items-end gap-2">
        <label className="sr-only" htmlFor="chat-input">
          پیام
        </label>
        <textarea
          id="chat-input"
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || pending}
          placeholder={placeholder}
          className="field-control max-h-36 min-h-12 flex-1 resize-none rounded-2xl px-4 py-3 leading-6"
        />
        <button
          type="submit"
          disabled={disabled || pending || !value.trim()}
          className="btn-primary min-h-12 min-w-12 shrink-0 px-0 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="ارسال"
        >
          <SendHorizontal className="h-4 w-4 -scale-x-100" aria-hidden />
        </button>
      </div>
      <p className="mx-auto mt-2 max-w-3xl text-[11px] text-muted-fg">
        <span className="sm:hidden">دکمه ارسال را بزنید</span>
        <span className="hidden sm:inline">Enter برای ارسال · Shift+Enter برای خط جدید</span>
      </p>
    </form>
  );
}
