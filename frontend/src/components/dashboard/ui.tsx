"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import type { LucideIcon } from "lucide-react";

export const easeOut = [0.22, 1, 0.36, 1] as const;

export function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "شب بخیر";
  if (hour < 12) return "صبح بخیر";
  if (hour < 17) return "ظهر بخیر";
  if (hour < 21) return "عصر بخیر";
  return "شب بخیر";
}

export function DashboardPage({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 ${className}`}
    >
      {children}
    </div>
  );
}

type PanelProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  hover?: boolean;
  padding?: string;
} & Omit<HTMLMotionProps<"section">, "children">;

export function DashboardPanel({
  children,
  className = "",
  delay = 0,
  hover = true,
  padding = "p-5 sm:p-6",
  ...rest
}: PanelProps) {
  const reduce = useReducedMotion();

  return (
    <motion.section
      className={`dash-panel relative overflow-hidden rounded-[1.35rem] border border-border/70 bg-surface/90 shadow-[var(--shadow-lift)] ${padding} ${
        hover ? "dash-panel-hover" : ""
      } ${className}`}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: easeOut }}
      {...rest}
    >
      {children}
    </motion.section>
  );
}

export function PanelHeader({
  kicker,
  title,
  description,
  icon: Icon,
  action,
}: {
  kicker?: string;
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {kicker ? (
          <p className="text-[11px] font-bold tracking-wide text-primary-deep">{kicker}</p>
        ) : null}
        <h2 className="mt-0.5 inline-flex items-center gap-2 text-lg font-extrabold tracking-tight">
          {Icon ? <Icon className="h-5 w-5 text-primary-deep" aria-hidden /> : null}
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm leading-6 text-muted-fg">{description}</p>
        ) : null}
      </div>
      {action}
    </header>
  );
}

export function AnimatedNumber({
  value,
  duration = 900,
  className = "",
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reduce) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduce]);

  return (
    <span className={className} dir="ltr">
      {reduce ? value : display}
    </span>
  );
}

export function ScoreRing({
  value,
  size = 108,
  label,
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={`ring-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--color-primary)" />
            <stop offset="100%" stopColor="var(--color-primary-deep)" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-soft)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#ring-${uid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - clamped / 100) }}
          transition={{ duration: 1.05, delay: 0.15, ease: easeOut }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedNumber
          value={clamped}
          className="font-display text-2xl font-bold tabular-nums leading-none"
        />
        {label ? (
          <span className="mt-1 text-[10px] font-semibold text-muted-fg">{label}</span>
        ) : null}
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  suffix,
  hint,
  icon: Icon,
  tone = "primary",
  delay = 0,
}: {
  label: string;
  value: number;
  suffix?: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: "primary" | "accent" | "muted";
  delay?: number;
}) {
  const toneClass =
    tone === "accent"
      ? "from-accent/20 to-accent/5 text-[#c45a20] dark:text-[#ffb088]"
      : tone === "muted"
        ? "from-muted-fg/15 to-transparent text-muted-fg"
        : "from-primary/20 to-primary/5 text-primary-deep";

  return (
    <DashboardPanel delay={delay} padding="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${toneClass}`}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        {suffix}
      </div>
      <p className="mt-4 text-xs font-semibold text-muted-fg">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums leading-none tracking-tight">
        <AnimatedNumber value={value} />
      </p>
      {hint ? <div className="mt-2 text-xs font-medium text-muted-fg">{hint}</div> : null}
    </DashboardPanel>
  );
}

export function DashboardMessage({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <DashboardPage>
      <DashboardPanel hover={false} padding="px-5 py-12 sm:px-8" className="mx-auto max-w-lg text-center">
        <p className="font-extrabold text-foreground">{title}</p>
        {body ? <p className="mt-2 text-sm leading-7 text-muted-fg">{body}</p> : null}
        {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
      </DashboardPanel>
    </DashboardPage>
  );
}

export function DashboardSkeleton({ label }: { label: string }) {
  return (
    <DashboardPage>
      <div className="flex min-h-[40vh] flex-col gap-6" role="status" aria-label={label}>
        <div className="grid gap-4 xl:grid-cols-12">
          <div className="skeleton-block h-44 rounded-[1.35rem] xl:col-span-7" />
          <div className="grid gap-4 sm:grid-cols-3 xl:col-span-5 xl:grid-cols-1">
            <div className="skeleton-block h-24 rounded-[1.35rem]" />
            <div className="skeleton-block h-24 rounded-[1.35rem]" />
            <div className="skeleton-block h-24 rounded-[1.35rem]" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="skeleton-block h-72 rounded-[1.35rem]" />
          <div className="skeleton-block h-72 rounded-[1.35rem]" />
        </div>
        <div className="skeleton-block h-64 rounded-[1.35rem]" />
        <p className="text-center text-sm text-muted-fg">{label}</p>
      </div>
    </DashboardPage>
  );
}
