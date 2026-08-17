"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Equal } from "lucide-react";
import { SUBJECTS, type SubjectId } from "@/lib/auth/types";
import type { SubjectScore } from "@/lib/dashboard/types";

type SubjectComparisonProps = {
  scores: SubjectScore[];
  /** Parent copy talks about the child; student copy is second-person. */
  audience?: "student" | "parent";
  className?: string;
};

function subjectLabel(subject: SubjectId) {
  return SUBJECTS.find((s) => s.id === subject)?.label ?? subject;
}

function deltaCopy(delta: number) {
  if (delta > 0) return `${delta} امتیاز بالاتر از میانگین`;
  if (delta < 0) return `${Math.abs(delta)} امتیاز پایین‌تر از میانگین`;
  return "هم‌سطح میانگین هم‌پایه";
}

export function SubjectComparison({
  scores,
  audience = "student",
  className = "",
}: SubjectComparisonProps) {
  const reduceMotion = useReducedMotion();
  const isParent = audience === "parent";

  const ranked = useMemo(
    () =>
      [...scores].sort((a, b) => {
        const da = a.score - a.peerAverage;
        const db = b.score - b.peerAverage;
        return db - da;
      }),
    [scores],
  );

  const aheadCount = scores.filter((s) => s.score > s.peerAverage).length;
  const behindCount = scores.filter((s) => s.score < s.peerAverage).length;

  const summary = isParent
    ? aheadCount > behindCount
      ? `در ${aheadCount} درس از میانگین هم‌پایه جلوتر است`
      : behindCount > aheadCount
        ? `در ${behindCount} درس جای پیشرفت دارد`
        : "نزدیک به میانگین هم‌پایه است"
    : aheadCount > behindCount
      ? `در ${aheadCount} درس از میانگین هم‌پایه جلوتری`
      : behindCount > aheadCount
        ? `در ${behindCount} درس جای پیشرفت داری`
        : "نزدیک به میانگین هم‌پایه‌ات هستی";

  return (
    <section
      className={`dash-panel relative overflow-hidden rounded-[1.35rem] border border-border/70 bg-surface/90 shadow-[var(--shadow-lift)] ${className}`}
    >
      <div
        className="pointer-events-none absolute -start-20 top-0 h-40 w-40 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -end-16 bottom-0 h-36 w-36 rounded-full bg-accent/10 blur-3xl"
        aria-hidden
      />

      <header className="relative flex flex-col gap-4 border-b border-border/60 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div>
          <p className="text-xs font-bold tracking-wide text-primary-deep">سیگنال درسی</p>
          <h2 className="mt-1 text-lg font-extrabold sm:text-xl">مقایسه درسی</h2>
          <p className="mt-1 max-w-md text-sm leading-6 text-muted-fg">{summary}</p>
        </div>

        <ul className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted-fg">
          <li className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface/80 px-3 py-1.5">
            <span
              className="h-2.5 w-5 rounded-full bg-gradient-to-l from-primary to-primary-deep"
              aria-hidden
            />
            {isParent ? "نمره فرزند" : "نمره تو"}
          </li>
          <li className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface/80 px-3 py-1.5">
            <span
              className="relative flex h-3 w-3 items-center justify-center"
              aria-hidden
            >
              <span className="absolute h-3 w-3 rounded-full bg-night/15" />
              <span className="relative h-1.5 w-1.5 rounded-full bg-night" />
            </span>
            میانگین هم‌پایه
          </li>
        </ul>
      </header>

      <ol className="relative divide-y divide-border/50 px-2 py-2 sm:px-3">
        {ranked.map((item, index) => {
          const delta = item.score - item.peerAverage;
          const ahead = delta > 0;
          const tied = delta === 0;
          const barWidth = Math.min(100, Math.max(0, item.score));
          const peerPos = Math.min(100, Math.max(0, item.peerAverage));

          return (
            <li key={item.subject}>
              <article className="group rounded-2xl px-3 py-4 transition-colors duration-200 hover:bg-soft/35 sm:px-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[11px] font-bold tabular-nums text-muted-fg/80">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-base font-extrabold tracking-tight">
                        {subjectLabel(item.subject)}
                      </h3>
                    </div>
                    <p
                      className={`mt-1 inline-flex max-w-[14rem] items-center gap-1 text-xs font-bold sm:max-w-none ${
                        tied
                          ? "text-muted-fg"
                          : ahead
                            ? "text-primary-deep"
                            : "text-accent"
                      }`}
                    >
                      {tied ? (
                        <Equal className="h-3.5 w-3.5" aria-hidden />
                      ) : ahead ? (
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
                      )}
                      {deltaCopy(delta)}
                    </p>
                  </div>

                  <div className="shrink-0 text-end">
                    <p
                      className="font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums sm:text-3xl"
                      dir="ltr"
                    >
                      {item.score}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-muted-fg">
                      میانگین{" "}
                      <span className="font-bold tabular-nums text-foreground/80" dir="ltr">
                        {item.peerAverage}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div
                    className="relative h-3.5 w-full overflow-visible rounded-full bg-soft"
                    role="img"
                    aria-label={`${subjectLabel(item.subject)}: نمره ${item.score}، میانگین هم‌پایه ${item.peerAverage}`}
                  >
                    {/* scale ticks */}
                    <div className="pointer-events-none absolute inset-0 flex justify-between px-[1px]" aria-hidden>
                      {[0, 1, 2, 3, 4].map((tick) => (
                        <span key={tick} className="h-full w-px bg-border/50" />
                      ))}
                    </div>

                    <motion.div
                      className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-l from-primary via-primary to-primary-deep shadow-[0_0_0_1px_rgba(13,148,136,0.2),0_6px_16px_rgba(13,148,136,0.28)]"
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{ width: `${barWidth}%` }}
                      transition={{
                        duration: 0.7,
                        delay: index * 0.08,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    />

                    {/* peer constellation pin */}
                    <div
                      className="absolute top-1/2 z-10 -translate-y-1/2"
                      style={{ insetInlineStart: `calc(${peerPos}% - 7px)` }}
                    >
                      <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                        <span className="absolute inset-0 rounded-full bg-surface shadow-[0_0_0_1px_var(--color-border)]" />
                        <span className="absolute inset-[-3px] rounded-full bg-accent/25 blur-[2px]" />
                        <span className="relative h-2 w-2 rounded-full bg-night" />
                      </span>
                      <span className="sr-only">میانگین هم‌پایه: {item.peerAverage}</span>
                    </div>
                  </div>

                  <div className="mt-2 flex justify-between text-[10px] font-medium tabular-nums text-muted-fg/80">
                    <span>۰</span>
                    <span>۵۰</span>
                    <span>۱۰۰</span>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      <footer className="relative border-t border-border/60 px-5 py-3 sm:px-6">
        <p className="text-xs leading-6 text-muted-fg">
          {isParent
            ? "نقطه تیره میانگین ناشناس هم‌پایه است. میله فیروزه‌ای نمره فعلی فرزند را نشان می‌دهد."
            : "نقطه تیره میانگین ناشناس هم‌پایه‌ات است. میله فیروزه‌ای نمره فعلی تو را نشان می‌دهد."}
        </p>
      </footer>
    </section>
  );
}
