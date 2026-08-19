"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Flame,
  MessageCircle,
  Minus,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { GRADES, SUBJECTS } from "@/lib/auth/types";
import { getStudentDashboard } from "@/lib/api/dashboard";
import { getSubjectLabel } from "@/lib/curriculum";
import { DashboardError, type StudentDashboardData, type TopicMastery } from "@/lib/dashboard/types";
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
  const reduce = useReducedMotion();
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
    return <DashboardSkeleton label="در حال آماده‌سازی پیشرفت تحصیلی…" />;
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

  const deltaPositive = data.weeklyDelta >= 0;
  const peerDelta = data.overallScore - data.peerOverallAverage;

  return (
    <DashboardPage>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-12 xl:items-stretch">
        <DashboardPanel className="sm:col-span-2 lg:col-span-4 xl:col-span-4" padding="p-4">
          <div className="flex h-full flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-primary-deep">{timeGreeting()}</p>
              <h1 className="mt-0.5 text-xl font-extrabold tracking-tight">سلام {firstName}</h1>
              <p className="mt-1 text-xs leading-5 text-muted-fg">
                {gradeLabel ? `${gradeLabel} · ` : ""}
                مسیر امروز و مقایسه ناشناس با هم‌پایه
              </p>
            </div>
            <Link href="/chat" className="btn-primary btn-compact w-full shrink-0 sm:w-auto">
              <MessageCircle className="h-4 w-4" aria-hidden />
              معلم هوشمند
            </Link>
          </div>
        </DashboardPanel>

        <DashboardPanel
          className="flex items-center justify-center xl:col-span-2"
          padding="px-3 py-3"
        >
          <ScoreRing value={data.overallScore} label="نمره کلی" />
        </DashboardPanel>

        <StatCard
          className="xl:col-span-2"
          delay={0.04}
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
          className="xl:col-span-2"
          delay={0.08}
          icon={Flame}
          tone="accent"
          label="روزهای پیاپی"
          value={data.streakDays}
          hint="پیوستگی مطالعه"
        />
        <StatCard
          className="xl:col-span-2"
          delay={0.12}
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

      <div className="mt-3 grid gap-3 lg:grid-cols-12 lg:items-stretch">
        <div className="h-full min-h-0 lg:col-span-7">
          <TodayTasksCard delay={0.08} />
        </div>
        <DashboardPanel delay={0.1} className="flex h-full flex-col lg:col-span-5">
          <PanelHeader
            icon={Sparkles}
            title="برنامه امروز"
            description="بر اساس نقاط ضعف فعلی"
          />
          <ol className="min-h-0 flex-1 space-y-0">
            {data.studyPlan.map((item, index) => (
              <li key={item.id} className="relative flex gap-2.5 pb-3 last:pb-0">
                {index < data.studyPlan.length - 1 ? (
                  <span
                    className="absolute start-[13px] top-7 h-[calc(100%-8px)] w-px bg-border"
                    aria-hidden
                  />
                ) : null}
                <span className="relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-soft text-[11px] font-extrabold text-primary-deep">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 rounded-xl border border-border/70 bg-surface/70 px-3 py-2">
                  <p className="text-sm font-bold leading-5">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-primary-deep">
                    {getSubjectLabel(item.subject)} · حدود {item.durationMinutes} دقیقه
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-3 border-t border-border/70 pt-3">
            <h3 className="text-xs font-extrabold">قوی‌ترین مباحث</h3>
            <ul className="mt-1.5 space-y-1.5">
              {data.strongTopics.map((topic) => (
                <li key={topic.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {topic.topic}
                    <span className="ms-1 text-[11px] text-muted-fg">
                      ({SUBJECTS.find((s) => s.id === topic.subject)?.label})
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

      <div className="mt-3 grid gap-3 lg:grid-cols-12 lg:items-stretch">
        <DashboardPanel delay={0.14} className="flex h-full flex-col lg:col-span-4">
          <PanelHeader
            kicker="عملکرد"
            title="نقشه دروس"
            description="رادار نسبت به میانگین هم‌پایه"
          />
          <div className="flex min-h-0 flex-1 items-center">
            <RadarChart scores={data.subjectScores} />
          </div>
        </DashboardPanel>

        <DashboardPanel delay={0.18} className="flex h-full flex-col lg:col-span-4">
          <PanelHeader kicker="روند" title="روند هفتگی" description="شش هفته اخیر" />
          <div className="flex min-h-0 flex-1 items-center">
            <LineChart points={data.weeklyTrend} />
          </div>
        </DashboardPanel>

        <DashboardPanel delay={0.22} className="flex h-full flex-col lg:col-span-4">
          <PanelHeader
            icon={Target}
            title="ضعیف‌ترین مباحث"
            description="شروع سریع با معلم هوشمند"
          />
          <ul className="min-h-0 flex-1 space-y-2">
            {data.weakTopics.map((topic, index) => (
              <motion.li
                key={topic.id}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.24 + index * 0.05, ease: easeOut }}
                className="rounded-xl border border-border/70 bg-soft/20 px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{topic.topic}</p>
                    <p className="text-[11px] font-medium text-primary-deep">
                      {getSubjectLabel(topic.subject)}
                    </p>
                  </div>
                  <div className="inline-flex shrink-0 items-center gap-1.5 text-sm font-extrabold">
                    <TrendIcon trend={topic.trend} />
                    <span dir="ltr">{topic.mastery}٪</span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-l from-accent to-primary"
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${topic.mastery}%` }}
                    transition={{ duration: 0.6, delay: 0.28 + index * 0.05, ease: easeOut }}
                  />
                </div>
                <Link
                  href={chatHrefForTopic(topic)}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-primary-deep transition hover:text-primary"
                >
                  تمرین
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </motion.li>
            ))}
          </ul>
        </DashboardPanel>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-12 lg:items-stretch">
        <motion.div
          className="h-full min-h-0 lg:col-span-7"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.24, ease: easeOut }}
        >
          <SubjectComparison scores={data.subjectScores} className="h-full" />
        </motion.div>

        <DashboardPanel delay={0.28} className="flex h-full flex-col lg:col-span-5">
          <PanelHeader title="فعالیت اخیر" description="از تاریخچه گفتگو با معلم هوشمند" />
          <ul className="min-h-0 flex-1 divide-y divide-border/60">
            {data.recentActivity.map((item) => {
              const content = (
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{item.title}</p>
                    <p className="text-[11px] text-muted-fg">
                      {item.subject ? getSubjectLabel(item.subject) : "عمومی"} · {item.at}
                    </p>
                  </div>
                  {item.href ? (
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-primary-deep" aria-hidden />
                  ) : null}
                </div>
              );
              return (
                <li key={item.id}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="-mx-1 block rounded-lg px-1 transition hover:bg-soft/40"
                    >
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ul>
        </DashboardPanel>
      </div>
    </DashboardPage>
  );
}
