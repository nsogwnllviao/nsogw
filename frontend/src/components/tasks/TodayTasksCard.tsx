"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ListTodo } from "lucide-react";
import { listTasks, updateTask } from "@/lib/api/tasks";
import { getSubjectLabel } from "@/lib/curriculum";
import type { SubjectId } from "@/lib/auth/types";
import {
  KIND_LABELS,
  PRIORITY_LABELS,
  TaskError,
  formatFaShortDay,
  formatMinutes,
  type Task,
} from "@/lib/tasks/types";
import { toFaDigits } from "@/lib/calendar/jalali";
import { DashboardPanel, PanelHeader } from "@/components/dashboard/ui";

export function TodayTasksCard({
  studentId,
  delay = 0.08,
}: {
  studentId?: string;
  delay?: number;
}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [overdue, setOverdue] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listTasks({ studentId });
        if (cancelled) return;
        const open = list.items
          .filter((task) => task.status !== "done")
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
          .slice(0, 5);
        setTasks(open);
        setOverdue(list.summary.overdue);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof TaskError ? err.message : "بارگذاری تسک‌ها ناموفق بود.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  async function toggle(task: Task) {
    try {
      const next = await updateTask(task.id, {
        status: task.status === "done" ? "todo" : "done",
      });
      setTasks((current) =>
        current.map((item) => (item.id === next.id ? next : item)),
      );
    } catch {
      setError("تغییر وضعیت تسک ناموفق بود.");
    }
  }

  return (
    <DashboardPanel delay={delay} className="flex h-full flex-col">
      <PanelHeader
        icon={ListTodo}
        title="تسک‌های امروز"
        description={
          overdue > 0
            ? `${toFaDigits(overdue)} مورد عقب‌افتاده`
            : "برنامه مطالعه و تکلیف"
        }
        action={
          <Link
            href="/tasks"
            className="text-xs font-bold text-primary-deep hover:text-primary"
          >
            میز کار
          </Link>
        }
      />
      {error ? (
        <p className="text-sm text-muted-fg">{error}</p>
      ) : tasks.length === 0 ? (
        <p className="text-sm leading-6 text-muted-fg">
          تسک بازی برای امروز نیست. از میز کار برنامه جدید بسازید.
        </p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-1.5">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex items-start gap-2 rounded-xl border border-border/70 px-2.5 py-2"
            >
              <button
                type="button"
                onClick={() => void toggle(task)}
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border ${
                  task.status === "done"
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border"
                }`}
                aria-label="تغییر وضعیت"
              >
                <Check className="h-3.5 w-3.5" aria-hidden />
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-bold leading-5 ${task.status === "done" ? "line-through text-muted-fg" : ""}`}>
                  {task.title}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-fg">
                  {getSubjectLabel(task.subject as SubjectId)} · {KIND_LABELS[task.kind]} ·{" "}
                  {PRIORITY_LABELS[task.priority]} · {formatFaShortDay(task.dueDate)} ·{" "}
                  {formatMinutes(task.estimatedMinutes)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  );
}
