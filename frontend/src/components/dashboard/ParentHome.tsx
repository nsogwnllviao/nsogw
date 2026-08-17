"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CreditCard,
  Download,
  Flame,
  Info,
  MessageCircleQuestion,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { GRADES } from "@/lib/auth/types";
import { fetchMyChildren } from "@/lib/api/profile";
import { downloadWeeklyReportPdf, getParentDashboard } from "@/lib/api/dashboard";
import { getSubjectLabel } from "@/lib/curriculum";
import {
  DashboardError,
  type ParentAlert,
  type ParentDashboardData,
} from "@/lib/dashboard/types";
import { LineChart, RadarChart } from "./charts";
import { SubjectComparison } from "./SubjectComparison";

function AlertIcon({ severity }: { severity: ParentAlert["severity"] }) {
  if (severity === "urgent") {
    return <AlertTriangle className="h-4 w-4 text-accent" aria-hidden />;
  }
  if (severity === "attention") {
    return <Bell className="h-4 w-4 text-primary-deep" aria-hidden />;
  }
  return <Info className="h-4 w-4 text-muted-fg" aria-hidden />;
}

function severityStyles(severity: ParentAlert["severity"]) {
  if (severity === "urgent") return "border-accent/40 bg-accent/8";
  if (severity === "attention") return "border-primary/35 bg-soft/50";
  return "border-border bg-soft/25";
}

export function ParentHome() {
  const { user } = useAuth();
  const [data, setData] = useState<ParentDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missingChild, setMissingChild] = useState(false);
  const [loading, setLoading] = useState(true);
  const [answered, setAnswered] = useState<Record<string, boolean>>({});
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        setMissingChild(false);
        const children = await fetchMyChildren();
        const child = children[0];
        if (!child) {
          if (!cancelled) {
            setData(null);
            setMissingChild(true);
          }
          return;
        }
        const next = await getParentDashboard(child.id);
        if (!cancelled) setData(next);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof DashboardError ? err.message : "بارگذاری داشبورد اولیاء ناموفق بود.",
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

  const firstName = user.profile.fullName.split(" ")[0] ?? user.profile.fullName;

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-10 sm:px-4">
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
          <div
            className="h-10 w-10 animate-spin rounded-full border-2 border-soft border-t-primary"
            role="status"
            aria-label="در حال بارگذاری داشبورد اولیاء"
          />
          <p className="text-sm text-muted-fg">در حال آماده‌سازی پیشرفت فرزند…</p>
        </div>
      </main>
    );
  }

  if (missingChild) {
    return (
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-10 sm:px-4">
        <div className="rounded-[1.75rem] border border-border bg-surface/90 p-8 text-center shadow-[var(--shadow-lift)]">
          <p className="font-bold text-foreground">هنوز فرزندی به حساب شما متصل نیست.</p>
          <p className="mt-2 text-sm leading-7 text-muted-fg">
            کد دعوت دانش‌آموز را در پروفایل وارد کنید تا پیشرفت او اینجا دیده شود.
          </p>
          <Link href="/profile" className="btn-primary mt-6 inline-flex">
            پروفایل و کد دعوت
          </Link>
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

  const childFirst = data.child.fullName.split(" ")[0] ?? data.child.fullName;
  const gradeLabel = GRADES.find((g) => g.value === data.child.grade)?.label;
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
            <p className="text-sm font-semibold text-primary-deep">خانه ولی</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              سلام {firstName}؛ وضعیت {childFirst} اینجاست
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted-fg sm:text-base">
              {gradeLabel ? `${gradeLabel} · ` : ""}
              پیشرفت، اعلان‌های توجه، گزارش هفتگی و سوالات پایشی از گفتگوهای معلم هوشمند.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/billing" className="btn-primary w-full sm:w-auto">
              <CreditCard className="h-4 w-4" aria-hidden />
              اشتراک فرزند
            </Link>
            <Link href="/profile" className="btn-secondary w-full sm:w-auto">
              <BookOpen className="h-4 w-4" aria-hidden />
              پروفایل و کد دعوت
            </Link>
            <div className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold sm:w-auto">
              <Users className="h-4 w-4 text-primary-deep" aria-hidden />
              <span className="font-mono tracking-wider" dir="ltr">
                {data.child.inviteCode}
              </span>
            </div>
          </div>
        </div>

        <dl className="relative mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-soft/35 px-4 py-3">
            <dt className="text-xs font-medium text-muted-fg">نمره کلی فرزند</dt>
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

      <section className="mt-6 rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
        <header className="mb-4">
          <h2 className="inline-flex items-center gap-2 text-lg font-extrabold">
            <Bell className="h-5 w-5 text-accent" aria-hidden />
            اعلان‌های توجه
          </h2>
          <p className="mt-1 text-sm text-muted-fg">وقتی پیشرفت نیاز به پیگیری ویژه دارد</p>
        </header>
        <ul className="space-y-3">
          {data.alerts.map((alert) => (
            <li
              key={alert.id}
              className={`rounded-2xl border px-4 py-3 ${severityStyles(alert.severity)}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="inline-flex items-center gap-2 font-bold">
                  <AlertIcon severity={alert.severity} />
                  {alert.title}
                </div>
                <span className="text-xs font-medium text-muted-fg">{alert.at}</span>
              </div>
              <p className="mt-2 text-sm leading-7 text-muted-fg">{alert.body}</p>
              {alert.subject ? (
                <p className="mt-1 text-xs font-bold text-primary-deep">
                  {getSubjectLabel(alert.subject)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <header className="mb-4">
            <h2 className="text-lg font-extrabold">نقشه دروس</h2>
            <p className="mt-1 text-sm text-muted-fg">رادار عملکرد نسبت به میانگین هم‌پایه</p>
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

      <SubjectComparison scores={data.subjectScores} audience="parent" />

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6 lg:col-span-3">
          <header className="mb-4">
            <h2 className="text-lg font-extrabold">{data.weeklyReport.weekLabel}</h2>
            <p className="mt-1 text-sm text-muted-fg">خلاصه عملکرد قابل دانلود</p>
          </header>
          <p className="text-sm leading-7 text-muted-fg">{data.weeklyReport.summary}</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-extrabold text-primary-deep">نقاط قوت</h3>
              <ul className="mt-2 space-y-2">
                {data.weeklyReport.highlights.map((item) => (
                  <li key={item} className="text-sm leading-6 text-muted-fg">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-accent">تمرکز پیشنهادی</h3>
              <ul className="mt-2 space-y-2">
                {data.weeklyReport.focusAreas.map((item) => (
                  <li key={item} className="text-sm leading-6 text-muted-fg">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary mt-5"
            disabled={downloading}
            onClick={() => {
              void (async () => {
                setDownloadError(null);
                setDownloading(true);
                try {
                  await downloadWeeklyReportPdf(data.child.id);
                } catch (err) {
                  setDownloadError(
                    err instanceof DashboardError ? err.message : "دانلود گزارش ناموفق بود.",
                  );
                } finally {
                  setDownloading(false);
                }
              })();
            }}
          >
            <Download className="h-4 w-4" aria-hidden />
            {downloading ? "در حال آماده‌سازی…" : "دانلود گزارش هفتگی"}
          </button>
          {downloadError ? (
            <p className="mt-2 text-sm text-accent" role="alert">
              {downloadError}
            </p>
          ) : null}
        </section>

        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6 lg:col-span-2">
          <header className="mb-4">
            <h2 className="inline-flex items-center gap-2 text-lg font-extrabold">
              <MessageCircleQuestion className="h-5 w-5 text-primary-deep" aria-hidden />
              سوالات پایشی
            </h2>
            <p className="mt-1 text-sm text-muted-fg">برای گفت‌وگوی کوتاه با {childFirst}</p>
          </header>
          <ul className="space-y-3">
            {data.checkInQuestions.map((q, index) => {
              const done = answered[q.id];
              return (
                <li
                  key={q.id}
                  className="rounded-2xl border border-border/80 bg-surface/70 px-4 py-3"
                >
                  <p className="text-xs font-bold text-muted-fg">سوال {index + 1}</p>
                  <p className="mt-0.5 font-bold leading-6">{q.question}</p>
                  <p className="mt-1 text-xs leading-6 text-muted-fg">{q.hint}</p>
                  <button
                    type="button"
                    className={`mt-3 inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-bold transition ${
                      done
                        ? "bg-soft text-primary-deep"
                        : "border border-border bg-surface hover:border-primary/40"
                    }`}
                    onClick={() => setAnswered((prev) => ({ ...prev, [q.id]: true }))}
                    aria-pressed={done}
                  >
                    {done ? "علامت‌گذاری شد" : "پرسیدم"}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <header className="mb-4">
            <h2 className="text-lg font-extrabold">ضعیف‌ترین مباحث</h2>
            <p className="mt-1 text-sm text-muted-fg">برای اولویت‌بندی حمایت در خانه</p>
          </header>
          <ul className="space-y-3">
            {data.weakTopics.map((topic) => (
              <li
                key={topic.id}
                className="rounded-2xl border border-border bg-soft/25 px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{topic.topic}</p>
                    <p className="text-xs font-medium text-primary-deep">
                      {getSubjectLabel(topic.subject)}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold">{topic.mastery}٪</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-accent to-primary"
                    style={{ width: `${topic.mastery}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[1.5rem] border border-border/80 bg-surface/90 p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <header className="mb-4">
            <h2 className="text-lg font-extrabold">فعالیت اخیر</h2>
            <p className="mt-1 text-sm text-muted-fg">خلاصه یادگیری فرزند</p>
          </header>
          <ul className="divide-y divide-border/70">
            {data.recentActivity.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-bold">{item.title}</p>
                  <p className="text-xs text-muted-fg">
                    {item.subject ? getSubjectLabel(item.subject) : "عمومی"} · {item.at}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-border/70 pt-4">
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
                      ({getSubjectLabel(topic.subject)})
                    </span>
                  </span>
                  <span className="shrink-0 font-extrabold text-primary-deep">{topic.mastery}٪</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
