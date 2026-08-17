"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import {
  isFreeQuota,
  type ChatErrorCode,
  type DailyUsage,
} from "@/lib/chat/types";
import { PAID_DAILY_QUESTION_LIMIT } from "@/lib/billing/types";

type ChatQuotaBannerProps = {
  usage: DailyUsage | null;
  error: string | null;
  errorCode: ChatErrorCode | null;
};

export function ChatQuotaBanner({
  usage,
  error,
  errorCode,
}: ChatQuotaBannerProps) {
  const limitReached = Boolean(usage && usage.used >= usage.limit);
  const dailyLimit = errorCode === "DAILY_LIMIT" || limitReached;
  const free = isFreeQuota(usage);

  if (dailyLimit && free) {
    const limit = usage?.limit ?? 10;
    return (
      <div
        className="mx-4 mt-3 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 sm:mx-6"
        role="alert"
      >
        <div className="flex items-start gap-2 text-sm text-foreground">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <div>
            <p className="font-semibold">سهمیه رایگان امروز تمام شد</p>
            <p className="mt-1 leading-7 text-muted-fg">
              پلن رایگان {limit} سوال در روز است. با اشتراک دانش‌آموز تا{" "}
              {PAID_DAILY_QUESTION_LIMIT} سوال در روز می‌توانید همان امروز ادامه دهید.
            </p>
            <Link href="/billing?from=chat" className="btn-primary mt-3 min-h-10 px-4 text-sm">
              ارتقا اشتراک
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (dailyLimit && !free) {
    return (
      <div
        className="mx-4 mt-3 flex items-start gap-2 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-foreground sm:mx-6"
        role="alert"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
        <p>
          سهمیه امروز تمام شد ({usage?.limit} سوال). فردا دوباره تلاش کنید.
        </p>
      </div>
    );
  }

  if (!error) return null;

  return (
    <div
      className="mx-4 mt-3 flex items-start gap-2 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-foreground sm:mx-6"
      role="alert"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
      <p>{error}</p>
    </div>
  );
}
