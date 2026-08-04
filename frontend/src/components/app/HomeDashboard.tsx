"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, MessageCircle } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { GRADES, SUBJECTS } from "@/lib/auth/types";

export function HomeDashboard() {
  const { user } = useAuth();
  if (!user) return null;

  const gradeLabel = GRADES.find((g) => g.value === user.profile.grade)?.label;
  const subjectLabels = SUBJECTS.filter((s) => user.profile.subjects.includes(s.id)).map(
    (s) => s.label,
  );

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
      <section className="rounded-[1.75rem] border border-border/80 bg-surface/90 p-6 shadow-[var(--shadow-lift)] sm:p-8">
        <p className="text-sm font-semibold text-primary-deep">خوش آمدید</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {user.profile.fullName}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted-fg sm:text-base">
          {user.role === "student"
            ? "از معلم هوشمند سوال بپرس، تاریخچه گفتگوها را مرور کن و قدم‌به‌قدم یاد بگیر."
            : "پنل ولی آماده است. گزارش پیشرفت فرزند در اسپرینت‌های بعد کامل می‌شود."}
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-soft/40 px-4 py-3">
            <dt className="text-xs font-medium text-muted-fg">نقش</dt>
            <dd className="mt-1 font-bold">{user.role === "student" ? "دانش‌آموز" : "ولی"}</dd>
          </div>
          {user.role === "student" ? (
            <>
              <div className="rounded-2xl border border-border bg-soft/40 px-4 py-3">
                <dt className="text-xs font-medium text-muted-fg">پایه</dt>
                <dd className="mt-1 font-bold">{gradeLabel ?? "—"}</dd>
              </div>
              <div className="rounded-2xl border border-border bg-soft/40 px-4 py-3 sm:col-span-2">
                <dt className="text-xs font-medium text-muted-fg">دروس تمرکز</dt>
                <dd className="mt-1 font-bold">
                  {subjectLabels.length ? subjectLabels.join("، ") : "—"}
                </dd>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-border bg-soft/40 px-4 py-3">
              <dt className="text-xs font-medium text-muted-fg">کد دعوت فرزند</dt>
              <dd className="mt-1 font-mono font-bold tracking-wider" dir="ltr">
                {user.profile.childInviteCode ?? "—"}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          {user.role === "student" ? (
            <Link href="/chat" className="btn-primary">
              <MessageCircle className="h-4 w-4" aria-hidden />
              شروع گفتگو با معلم هوشمند
            </Link>
          ) : null}
          <Link href="/profile" className="btn-secondary">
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
