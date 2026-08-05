"use client";

import { SUBJECTS, type SubjectId } from "@/lib/auth/types";
import type { SubjectScore, WeeklyPoint } from "@/lib/dashboard/types";

function label(subject: SubjectId) {
  return SUBJECTS.find((s) => s.id === subject)?.label ?? subject;
}

type RadarChartProps = {
  scores: SubjectScore[];
};

export function RadarChart({ scores }: RadarChartProps) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 88;
  const levels = [0.25, 0.5, 0.75, 1];
  const n = Math.max(scores.length, 3);
  const angleStep = (Math.PI * 2) / n;

  function point(index: number, value: number) {
    const angle = -Math.PI / 2 + index * angleStep;
    const r = (value / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  }

  function polygon(values: number[]) {
    return values
      .map((v, i) => {
        const p = point(i, v);
        return `${p.x},${p.y}`;
      })
      .join(" ");
  }

  function shortLabel(subject: SubjectId) {
    const full = label(subject);
    return full.length > 10 ? `${full.slice(0, 9)}…` : full;
  }

  const studentPoly = polygon(scores.map((s) => s.score));
  const peerPoly = polygon(scores.map((s) => s.peerAverage));

  return (
    <figure className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="mx-auto h-auto w-full max-w-[280px]"
        role="img"
        aria-label="نمودار رادار عملکرد دروس نسبت به میانگین هم‌پایه"
      >
        {levels.map((level) => (
          <polygon
            key={level}
            points={polygon(Array.from({ length: n }, () => level * 100))}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="1"
          />
        ))}
        {scores.map((_, index) => {
          const outer = point(index, 100);
          return (
            <line
              key={index}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="var(--color-border)"
              strokeWidth="1"
            />
          );
        })}
        <polygon
          points={peerPoly}
          fill="color-mix(in srgb, var(--color-muted-fg) 14%, transparent)"
          stroke="var(--color-muted-fg)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <polygon
          points={studentPoly}
          fill="color-mix(in srgb, var(--color-primary) 22%, transparent)"
          stroke="var(--color-primary)"
          strokeWidth="2.25"
        />
        {scores.map((score, index) => {
          const tip = point(index, 118);
          const full = label(score.subject);
          return (
            <text
              key={score.subject}
              x={tip.x}
              y={tip.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-foreground text-[10px] font-bold sm:text-[11px]"
            >
              <title>{full}</title>
              {shortLabel(score.subject)}
            </text>
          );
        })}
      </svg>
      <figcaption className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-fg">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden />
          عملکرد تو
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm border border-dashed border-muted-fg bg-muted-fg/20"
            aria-hidden
          />
          میانگین هم‌پایه
        </span>
      </figcaption>
    </figure>
  );
}

type LineChartProps = {
  points: WeeklyPoint[];
};

export function LineChart({ points }: LineChartProps) {
  const width = 420;
  const height = 200;
  const padX = 28;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const min = 40;
  const max = 100;

  function xy(index: number, value: number) {
    const x = padX + (index / Math.max(points.length - 1, 1)) * innerW;
    const y = padY + (1 - (value - min) / (max - min)) * innerH;
    return { x, y };
  }

  function path(values: number[]) {
    return values
      .map((v, i) => {
        const p = xy(i, v);
        return `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`;
      })
      .join(" ");
  }

  const studentPath = path(points.map((p) => p.score));
  const peerPath = path(points.map((p) => p.peerAverage));

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="روند هفتگی پیشرفت تحصیلی"
      >
        {[0, 0.5, 1].map((t) => {
          const y = padY + (1 - t) * innerH;
          return (
            <line
              key={t}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="var(--color-border)"
              strokeWidth="1"
            />
          );
        })}
        <path
          d={peerPath}
          fill="none"
          stroke="var(--color-muted-fg)"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <path d={studentPath} fill="none" stroke="var(--color-primary)" strokeWidth="2.75" />
        {points.map((point, index) => {
          const p = xy(index, point.score);
          return (
            <g key={point.weekLabel}>
              <circle cx={p.x} cy={p.y} r="4.5" fill="var(--color-primary)" />
              <text
                x={p.x}
                y={height - 6}
                textAnchor="middle"
                className="fill-muted-fg text-[10px] font-medium"
              >
                {point.weekLabel.replace("هفته ", "ه")}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center text-xs text-muted-fg">
        خط ممتد: تو · خط‌چین: میانگین هم‌پایه (ناشناس)
      </figcaption>
    </figure>
  );
}

