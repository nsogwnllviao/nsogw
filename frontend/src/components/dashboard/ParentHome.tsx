"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Users } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";

/** Parent home stub — full parent analytics comes in a later sprint. */
export function ParentHome() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
      <section className="rounded-[1.75rem] border border-border/80 bg-surface/90 p-6 shadow-[var(--shadow-lift)] sm:p-8">
        <p className="text-sm font-semibold text-primary-deep">خانه ولی</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {user.profile.fullName}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted-fg sm:text-base">
          پنل پیشرفت فرزند در اسپرینت‌های بعد کامل می‌شود. فعلاً می‌توانی پروفایل و کد دعوت را مدیریت
          کنی.
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-soft/40 px-4 py-3">
            <dt className="text-xs font-medium text-muted-fg">نقش</dt>
            <dd className="mt-1 font-bold">ولی</dd>
          </div>
          <div className="rounded-2xl border border-border bg-soft/40 px-4 py-3">
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-fg">
              <Users className="h-3.5 w-3.5" aria-hidden />
              کد دعوت فرزند
            </dt>
            <dd className="mt-1 font-mono font-bold tracking-wider" dir="ltr">
              {user.profile.childInviteCode ?? "—"}
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/profile" className="btn-primary">
            <BookOpen className="h-4 w-4" aria-hidden />
            ویرایش پروفایل
          </Link>
          <Link href="/" className="btn-secondary">
            بازگشت به لندینگ
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
