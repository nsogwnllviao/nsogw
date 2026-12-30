"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";

export const CONTACT_EMAIL = "hello@nowvis.app";

const TOPICS = [
  "پشتیبانی حساب و اشتراک",
  "دموی مدرسه",
  "حریم خصوصی",
  "گزارش مشکل فنی",
  "سایر موضوع‌ها",
] as const;

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !message.trim()) {
      setError("نام و متن پیام را کامل کنید تا ایمیل آماده‌ی ارسال شود.");
      setOpened(false);
      return;
    }
    setError(null);

    const subject = `تماس از سایت Nowvis — ${topic}`;
    const body = [
      `نام: ${name.trim()}`,
      `ایمیل برای پاسخ: ${email.trim() || "—"}`,
      `موضوع: ${topic}`,
      "",
      message.trim(),
    ].join("\n");

    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate={false}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-2 block text-sm font-bold text-foreground">
            نام و نام خانوادگی <span className="text-danger">*</span>
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="نام شما"
            className="field-control"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-2 block text-sm font-bold text-foreground">
            ایمیل شما <span className="font-medium text-muted-fg">(برای پاسخ)</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="field-control text-left"
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-topic" className="mb-2 block text-sm font-bold text-foreground">
          موضوع پیام
        </label>
        <select
          id="contact-topic"
          name="topic"
          value={topic}
          onChange={(event) => setTopic(event.target.value as (typeof TOPICS)[number])}
          className="field-control"
        >
          {TOPICS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="mb-2 block text-sm font-bold text-foreground">
          متن پیام <span className="text-danger">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="پیام‌تان را بنویسید…"
          className="field-control resize-y"
          aria-describedby="contact-form-hint"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {opened ? (
        <p role="status" className="rounded-2xl bg-success-soft px-4 py-3 text-sm font-semibold text-success">
          برنامه‌ی ایمیل شما باز شد و پیام آماده‌ی ارسال است. اگر باز نشد، مستقیم به{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline" dir="ltr">
            {CONTACT_EMAIL}
          </a>{" "}
          ایمیل بزنید.
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" className="btn-primary w-full justify-center sm:w-auto">
          ارسال ایمیل
          <Send className="h-4 w-4 -scale-x-100" aria-hidden />
        </button>
        <p id="contact-form-hint" className="text-xs leading-6 text-muted-fg">
          ارسال از طریق برنامه‌ی ایمیل شما انجام می‌شود و پیام بدون واسطه به{" "}
          <span dir="ltr" className="font-semibold">
            {CONTACT_EMAIL}
          </span>{" "}
          می‌رسد.
        </p>
      </div>
    </form>
  );
}
