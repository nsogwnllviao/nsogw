"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";

export function BillingResult() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const status = searchParams.get("status");
  const fromChat = searchParams.get("from") === "chat";
  const paid = status === "paid";
  const isStudent = user?.role === "student";

  const continueHref = isStudent ? "/chat" : "/home";
  const continueLabel = isStudent ? "ادامه گفتگو" : "بازگشت به خانه";

  return (
    <main className="mx-auto flex w-full max-w-xl min-w-0 flex-1 items-center px-3 py-10 sm:px-4">
      <section className="w-full rounded-[1.75rem] border border-border/80 bg-surface/90 p-8 text-center shadow-[var(--shadow-lift)]">
        <span
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            paid ? "bg-soft text-primary-deep" : "bg-accent/15 text-accent"
          }`}
        >
          {paid ? (
            <CheckCircle2 className="h-7 w-7" aria-hidden />
          ) : (
            <CircleAlert className="h-7 w-7" aria-hidden />
          )}
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">
          {paid ? "اشتراک فعال شد" : "پرداخت کامل نشد"}
        </h1>
        <p className="mt-3 text-sm leading-7 text-muted-fg">
          {paid
            ? "سقف پرسش روزانه الان ۵۰ سوال است. می‌توانید همان امروز گفتگو را ادامه دهید."
            : "پرداخت تأیید نشد. سهمیه رایگان تغییری نکرده است؛ می‌توانید دوباره تلاش کنید."}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {paid ? (
            <Link href={fromChat && isStudent ? "/chat" : continueHref} className="btn-primary">
              {fromChat && isStudent ? "ادامه گفتگو" : continueLabel}
            </Link>
          ) : (
            <Link href="/billing" className="btn-primary">
              بازگشت به پلن‌ها
            </Link>
          )}
          <Link href="/home" className="btn-secondary">
            خانه
          </Link>
        </div>
      </section>
    </main>
  );
}
