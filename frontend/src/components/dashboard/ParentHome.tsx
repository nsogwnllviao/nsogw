"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  Check,
  Download,
  Flame,
  Info,
  MessageCircleQuestion,
  Sparkles,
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
import { TodayTasksCard } from "@/components/tasks/TodayTasksCard";
import {
  DashboardMessage,
  DashboardPage,
  DashboardPanel,
  DashboardSkeleton,
  PanelHeader,
  ScoreRing,
  StatCard,
  easeOut,
  timeGreeting,
} from "./ui";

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
  const reduce = useReducedMotion();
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
    return <DashboardSkeleton label="در حال آماده‌سازی پیشرفت فرزند…" />;
  }

  if (missingChild) {
    return (
      <DashboardMessage
        title="هنوز فرزندی به حساب شما متصل نیست."
        body="کد دعوت دانش‌آموز را در پروفایل وارد کنید تا پیشرفت او اینجا دیده شود."
        action={
          <Link href="/profile" className="btn-primary">
            پروفایل و کد دعوت
          </Link>
        }
      />
    );
  }

  if (error || !data) {
    return (
      <DashboardMessage
        title={error ?? "داده‌ای یافت نشد."}
        action={
          <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
            تلاش دوباره
          </button>
        }
      />
    );
  }

  const childFirst = data.child.fullName.split(" ")[0] ?? data.child.fullName;
  const gradeLabel = GRADES.find((g) => g.value === data.child.grade)?.label;
  const deltaPositive = data.weeklyDelta >= 0;
  const peerDelta = data.overallScore - data.peerOverallAverage;

  return (
    <DashboardPage>
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-12">
        <DashboardPanel className="xl:col-span-7" delay={0}>
          <div
            className="pointer-events-none absolute -start-16 -top-20 h-48 w-48 rounded-full bg-primary/15 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-24 -end-10 h-56 w-56 rounded-full bg-accent/12 blur-3xl"
            aria-hidden
          />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-primary-deep">{timeGreeting()}</p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                سلام {firstName}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-muted-fg sm:text-base">
                وضعیت {childFirst}
                {gradeLabel ? ` · ${gradeLabel}` : ""} — پیشرفت، اعلان‌ها و گزارش هفتگی از گفتگوهای معلم هوشمند.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface/80 px-3 text-sm font-semibold">
                  <Users className="h-4 w-4 text-primary-deep" aria-hidden />
                  <span className="font-mono tracking-wider" dir="ltr">
                    {data.child.inviteCode}
                  </span>
                </span>
              </div>
            </div>
            <ScoreRing value={data.overallScore} label="نمره کلی" />
          </div>
        </DashboardPanel>

        <div className="grid gap-4 sm:grid-cols-3 xl:col-span-5 xl:grid-cols-1">
          <StatCard
            delay={0.06}
            icon={TrendingUp}
            label="نسبت به هم‌پایه"
            value={Math.abs(peerDelta)}
            hint={
              <span className={peerDelta >= 0 ? "text-primary-deep" : "text-accent"}>
                {peerDelta >= 0 ? "بالاتر از میانگین" : "پایین‌تر از میانگین"}
              </span>
            }
            suffix={<span className="text-[11px] font-bold text-muted-fg">امتیاز</span>}
          />
          <StatCard
            delay={0.12}
            icon={Flame}
            tone="accent"
            label="روزهای پیاپی"
            value={data.streakDays}
            hint="پیوستگی مطالعه فرزند"
          />
          <StatCard
            delay={0.18}
            icon={Sparkles}
            label="سوال این هفته"
            value={data.questionsThisWeek}
            hint={
              <span
                className={`inline-flex items-center gap-1 font-bold ${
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
            }
          />
        </div>
      </div>

      <div className="mt-4 lg:mt-6">
        <TodayTasksCard studentId={data.child.id} />
      </div>

      <DashboardPanel delay={0.14} className="mt-4 lg:mt-6">
        <PanelHeader
          icon={Bell}
          title="اعلان‌های توجه"
          description="وقتی پیشرفت نیاز به پیگیری ویژه دارد"
        />
        <ul className="space-y-3">
          {data.alerts.map((alert, index) => (
            <motion.li
              key={alert.id}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18 + index * 0.06, ease: easeOut }}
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
            </motion.li>
          ))}
        </ul>
      </DashboardPanel>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-6">
        <DashboardPanel delay={0.2}>
          <PanelHeader
            kicker="عملکرد"
            title="نقشه دروس"
            description="رادار عملکرد نسبت به میانگین هم‌پایه"
          />
          <RadarChart scores={data.subjectScores} audience="parent" />
        </DashboardPanel>

        <DashboardPanel delay={0.26}>
          <PanelHeader kicker="روند" title="روند هفتگی" description="شش هفته اخیر" />
          <LineChart points={data.weeklyTrend} audience="parent" />
        </DashboardPanel>
      </div>

      <motion.div
        className="mt-4 lg:mt-6"
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.28, ease: easeOut }}
      >
        <SubjectComparison scores={data.subjectScores} audience="parent" />
      </motion.div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-5 lg:gap-6">
        <DashboardPanel delay={0.3} className="lg:col-span-3">
          <PanelHeader
            title={data.weeklyReport.weekLabel}
            description="خلاصه عملکرد قابل دانلود"
          />
          <p className="text-sm leading-7 text-muted-fg">{data.weeklyReport.summary}</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-primary/20 bg-soft/30 p-4">
              <h3 className="text-sm font-extrabold text-primary-deep">نقاط قوت</h3>
              <ul className="mt-2 space-y-2">
                {data.weeklyReport.highlights.map((item) => (
                  <li key={item} className="text-sm leading-6 text-muted-fg">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-accent/25 bg-accent/6 p-4">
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
        </DashboardPanel>

        <DashboardPanel delay={0.36} className="lg:col-span-2">
          <PanelHeader
            icon={MessageCircleQuestion}
            title="سوالات پایشی"
            description={`برای گفت‌وگوی کوتاه با ${childFirst}`}
          />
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
                    className={`mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold transition ${
                      done
                        ? "bg-soft text-primary-deep"
                        : "border border-border bg-surface hover:border-primary/40"
                    }`}
                    onClick={() => setAnswered((prev) => ({ ...prev, [q.id]: true }))}
                    aria-pressed={done}
                  >
                    {done ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        علامت‌گذاری شد
                      </>
                    ) : (
                      "پرسیدم"
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </DashboardPanel>
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-6">
        <DashboardPanel delay={0.38}>
          <PanelHeader
            title="ضعیف‌ترین مباحث"
            description="برای اولویت‌بندی حمایت در خانه"
          />
          <ul className="space-y-3">
            {data.weakTopics.map((topic, index) => (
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
                  <span className="text-sm font-extrabold" dir="ltr">
                    {topic.mastery}٪
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-l from-accent to-primary"
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${topic.mastery}%` }}
                    transition={{ duration: 0.7, delay: 0.42 + index * 0.06, ease: easeOut }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </DashboardPanel>

        <DashboardPanel delay={0.42}>
          <PanelHeader title="فعالیت اخیر" description="خلاصه یادگیری فرزند" />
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
                  <span className="shrink-0 font-extrabold text-primary-deep" dir="ltr">
                    {topic.mastery}٪
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </DashboardPanel>
      </div>
    </DashboardPage>
  );
}
