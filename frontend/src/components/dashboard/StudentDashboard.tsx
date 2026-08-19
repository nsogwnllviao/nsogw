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
                {gradeLabel ? `${gradeLabel} · ` : ""}
                مسیر امروزت، نقاط ضعف، و مقایسه ناشناس با هم‌پایه‌ها از گفتگوهای معلم هوشمند.
              </p>
              <Link href="/chat" className="btn-primary mt-5 w-full sm:w-auto">
                <MessageCircle className="h-4 w-4" aria-hidden />
                ادامه با معلم هوشمند
              </Link>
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
            suffix={
              <span className="text-[11px] font-bold text-muted-fg">امتیاز</span>
            }
          />
          <StatCard
            delay={0.12}
            icon={Flame}
            tone="accent"
            label="روزهای پیاپی"
            value={data.streakDays}
            hint="پیوستگی مطالعه"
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
        <TodayTasksCard />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-6">
        <DashboardPanel delay={0.16}>
          <PanelHeader
            kicker="عملکرد"
            title="نقشه دروس"
            description="رادار عملکرد در مقایسه با میانگین هم‌پایه"
          />
          <RadarChart scores={data.subjectScores} />
        </DashboardPanel>

        <DashboardPanel delay={0.22}>
          <PanelHeader
            kicker="روند"
            title="روند هفتگی"
            description="شش هفته اخیر"
          />
          <LineChart points={data.weeklyTrend} />
        </DashboardPanel>
      </div>

      <motion.div
        className="mt-4 lg:mt-6"
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.24, ease: easeOut }}
      >
        <SubjectComparison scores={data.subjectScores} />
      </motion.div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-5 lg:gap-6">
        <DashboardPanel delay={0.28} className="lg:col-span-3">
          <PanelHeader
            icon={Target}
            title="ضعیف‌ترین مباحث"
            description="پیشنهاد مطالعه هدفمند — شروع سریع با معلم هوشمند"
          />
          <ul className="space-y-3">
            {data.weakTopics.map((topic, index) => (
              <motion.li
                key={topic.id}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.32 + index * 0.06, ease: easeOut }}
                className="rounded-2xl border border-border/80 bg-soft/25 px-4 py-3 transition-colors hover:border-primary/35 hover:bg-soft/40"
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
                    <span dir="ltr">{topic.mastery}٪</span>
                  </div>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-l from-accent to-primary"
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${topic.mastery}%` }}
                    transition={{ duration: 0.7, delay: 0.38 + index * 0.06, ease: easeOut }}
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
              </motion.li>
            ))}
          </ul>
        </DashboardPanel>

        <DashboardPanel delay={0.34} className="lg:col-span-2">
          <PanelHeader
            icon={Sparkles}
            title="برنامه امروز"
            description="بر اساس نقاط ضعف فعلی"
          />
          <ol className="relative space-y-0">
            {data.studyPlan.map((item, index) => (
              <li key={item.id} className="relative flex gap-3 pb-4 last:pb-0">
                {index < data.studyPlan.length - 1 ? (
                  <span
                    className="absolute start-[15px] top-8 h-[calc(100%-12px)] w-px bg-border"
                    aria-hidden
                  />
                ) : null}
                <span className="relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-soft text-xs font-extrabold text-primary-deep">
                  {index + 1}
                </span>
                <div className="min-w-0 rounded-2xl border border-border/80 bg-surface/70 px-3 py-2.5">
                  <p className="font-bold leading-6">{item.title}</p>
                  <p className="mt-1 text-xs text-primary-deep">
                    {getSubjectLabel(item.subject)} · حدود {item.durationMinutes} دقیقه
                  </p>
                </div>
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
                  <span className="shrink-0 font-extrabold text-primary-deep" dir="ltr">
                    {topic.mastery}٪
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </DashboardPanel>
      </div>

      <DashboardPanel delay={0.38} className="mt-4 lg:mt-6">
        <PanelHeader
          title="فعالیت اخیر"
          description="از تاریخچه گفتگوها با معلم هوشمند"
        />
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
                  <Link
                    href={item.href}
                    className="-mx-2 block rounded-xl px-2 transition hover:bg-soft/40"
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
    </DashboardPage>
  );
}
