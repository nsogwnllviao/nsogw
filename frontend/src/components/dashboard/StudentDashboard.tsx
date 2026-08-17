"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Flame,
  MessageCircle,
  Target,
  TrendingDown,
  TrendingUp,
  Minus,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { GRADES, SUBJECTS } from "@/lib/auth/types";
import { getStudentDashboard } from "@/lib/api/dashboard";
import { getSubjectLabel } from "@/lib/curriculum";
import { DashboardError, type StudentDashboardData, type TopicMastery } from "@/lib/dashboard/types";
import { LineChart, RadarChart } from "./charts";
import { SubjectComparison } from "./SubjectComparison";

function TrendIcon({ trend }: { trend: TopicMastery["trend"] }) {
  if (trend === "up") return <TrendingUp className="h-3.5 w-3.5 text-primary-deep" aria-hidden />;
  if (trend === "down") return <TrendingDown className="h-3.5 w-3.5 text-accent" aria-hidden />;
  return <Minus className="h-3.5 w-3.5 text-muted-fg" aria-hidden />;
}

function chatHrefForTopic(topic: TopicMastery) {
  const q = new URLSearchParams({
    subject: topic.subject,
    prompt: topic.chatPrompt,
  });
  return `/chat?${q.toString()}`;
}

export function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const next = await getStudentDashboard();
        if (!cancelled) setData(next);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof DashboardError ? err.message : "بارگذاری داشبورد ناموفق بود.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!user) return null;

  const gradeLabel = GRADES.find((g) => g.value === user.profile.grade)?.label;
  const firstName = user.profile.fullName.split(" ")[0] ?? user.profile.fullName;

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-10 sm:px-4">
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
          <div
            className="h-10 w-10 animate-spin rounded-full border-2 border-soft border-t-primary"
            role="status"
            aria-label="در حال بارگذاری داشبورد"
          />
          <p className="text-sm text-muted-fg">در حال آماده‌سازی پیشرفت تحصیلی…</p>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-10 sm:px-4">
        <div className="rounded-[1.75rem] border border-border bg-surface/90 p-8 text-center shadow-[var(--shadow-lift)]">
          <p className="font-bold text-foreground">{error ?? "داده‌ای یافت نشد."}</p>
          <button
            type="button"
            className="btn-primary mt-6"
            onClick={() => window.location.reload()}
          >
            تلاش دوباره
          </button>
        </div>
      </main>
    );
  }

  const deltaPositive = data.weeklyDelta >= 0;

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-8 sm:px-4 sm:py-10">
      <section className="relative overflow-hidden rounded-[1.75rem] border border-border/80 bg-surface/90 p-6 shadow-[var(--shadow-lift)] sm:p-8">
        <div
          className="pointer-events-none absolute -start-16 -top-20 h-48 w-48 rounded-full bg-primary/15 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-24 -end-10 h-56 w-56 rounded-full bg-accent/15 blur-3xl"
          aria-hidden
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary-deep">خانه دانش‌آموز</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              سلام {firstName}؛ مسیر امروزت اینجاست
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted-fg sm:text-base">
              {gradeLabel ? `${gradeLabel} · ` : ""}
              پیشرفت دروس، نقاط ضعف، و مقایسه ناشناس با هم‌پایه‌ها از گفتگوهای معلم هوشمند.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/chat" className="btn-primary w-full sm:w-auto">
              <MessageCircle className="h-4 w-4" aria-hidden />
              ادامه با معلم هوشمند
            </Link>
            <Link href="/billing" className="btn-secondary w-full sm:w-auto">
              <Sparkles className="h-4 w-4" aria-hidden />
              اشتراک
            </Link>
            <Link href="/profile" className="btn-secondary w-full sm:w-auto">
              <BookOpen className="h-4 w-4" aria-hidden />
              پروفایل
            </Link>
          </div>
        </div>

        <dl className="relative mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-soft/35 px-4 py-3">
            <dt className="text-xs font-medium text-muted-fg">نمره کلی</dt>
            <dd className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-primary-deep">{data.overallScore}</span>
              <span className="text-xs text-muted-fg">از ۱۰۰</span>
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-soft/35 px-4 py-3">
            <dt className="text-xs font-medium text-muted-fg">نسبت به هم‌پایه</dt>
            <dd className="mt-1 text-2xl font-extrabold">
              {data.overallScore >= data.peerOverallAverage ? "+" : ""}
              {data.overallScore - data.peerOverallAverage}
              <span className="ms-1 text-xs font-medium text-muted-fg">امتیاز</span>
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-soft/35 px-4 py-3">
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-fg">
              <Flame className="h-3.5 w-3.5 text-accent" aria-hidden />
              روزهای پیاپی
            </dt>
            <dd className="mt-1 text-2xl font-extrabold">{data.streakDays}</dd>
          </div>
          <div className="rounded-2xl border border-border bg-soft/35 px-4 py-3">
            <dt className="text-xs font-medium text-muted-fg">سوال این هفته</dt>
            <dd className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold">{data.questionsThisWeek}</span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${
                  deltaPositive ? "text-primary-deep" : "text-accent"
                }`}
              >
                {deltaPositive ? (
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" aria-hidden />
                )}
                {deltaPositive ? "+" : ""}
                {data.weeklyDelta} در ۶ هفته
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <header className="mb-4">
            <h2 className="text-lg font-extrabold">نقشه دروس</h2>
            <p className="mt-1 text-sm text-muted-fg">رادار عملکرد در مقایسه با میانگین هم‌پایه</p>
          </header>
          <RadarChart scores={data.subjectScores} />
        </section>

        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <header className="mb-4">
            <h2 className="text-lg font-extrabold">روند هفتگی</h2>
            <p className="mt-1 text-sm text-muted-fg">شش هفته اخیر · خطی</p>
          </header>
          <LineChart points={data.weeklyTrend} />
        </section>
      </div>

      <SubjectComparison scores={data.subjectScores} />

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6 lg:col-span-3">
          <header className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="inline-flex items-center gap-2 text-lg font-extrabold">
                <Target className="h-5 w-5 text-accent" aria-hidden />
                ضعیف‌ترین مباحث
              </h2>
              <p className="mt-1 text-sm text-muted-fg">پیشنهاد مطالعه هدفمند — شروع سریع با معلم هوشمند</p>
            </div>
          </header>
          <ul className="space-y-3">
            {data.weakTopics.map((topic) => (
              <li
                key={topic.id}
                className="rounded-2xl border border-border bg-soft/25 px-4 py-3 transition hover:border-primary/35"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{topic.topic}</p>
                    <p className="text-xs font-medium text-primary-deep">
                      {getSubjectLabel(topic.subject)}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 text-sm font-extrabold">
                    <TrendIcon trend={topic.trend} />
                    <span>{topic.mastery}٪</span>
                  </div>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-accent to-primary"
                    style={{ width: `${topic.mastery}%` }}
                  />
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-fg">{topic.suggestion}</p>
                <Link
                  href={chatHrefForTopic(topic)}
                  className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-primary-deep transition hover:text-primary"
                >
                  تمرین با معلم هوشمند
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6 lg:col-span-2">
          <header className="mb-4">
            <h2 className="inline-flex items-center gap-2 text-lg font-extrabold">
              <Sparkles className="h-5 w-5 text-primary-deep" aria-hidden />
              برنامه امروز
            </h2>
            <p className="mt-1 text-sm text-muted-fg">بر اساس نقاط ضعف فعلی</p>
          </header>
          <ol className="space-y-3">
            {data.studyPlan.map((item, index) => (
              <li
                key={item.id}
                className="rounded-2xl border border-border/80 bg-surface/70 px-4 py-3"
              >
                <p className="text-xs font-bold text-muted-fg">گام {index + 1}</p>
                <p className="mt-0.5 font-bold">{item.title}</p>
                <p className="mt-1 text-xs text-primary-deep">
                  {getSubjectLabel(item.subject)} · حدود {item.durationMinutes} دقیقه
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-5 border-t border-border/70 pt-4">
            <h3 className="text-sm font-extrabold">قوی‌ترین مباحث</h3>
            <ul className="mt-2 space-y-2">
              {data.strongTopics.map((topic) => (
                <li
                  key={topic.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 truncate font-medium">
                    {topic.topic}
                    <span className="ms-1 text-xs text-muted-fg">
                      ({SUBJECTS.find((s) => s.id === topic.subject)?.label})
                    </span>
                  </span>
                  <span className="shrink-0 font-extrabold text-primary-deep">{topic.mastery}٪</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
        <header className="mb-4">
          <h2 className="text-lg font-extrabold">فعالیت اخیر</h2>
            <p className="mt-1 text-sm text-muted-fg">از تاریخچه گفتگوها با معلم هوشمند</p>
        </header>
        <ul className="divide-y divide-border/70">
          {data.recentActivity.map((item) => {
            const content = (
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-bold">{item.title}</p>
                  <p className="text-xs text-muted-fg">
                    {item.subject ? getSubjectLabel(item.subject) : "عمومی"} · {item.at}
                  </p>
                </div>
                {item.href ? (
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-primary-deep">
                    باز کردن
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </span>
                ) : null}
              </div>
            );
            return (
              <li key={item.id}>
                {item.href ? (
                  <Link href={item.href} className="block transition hover:bg-soft/30">
                    {content}
                  </Link>
                ) : (
                  content
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
