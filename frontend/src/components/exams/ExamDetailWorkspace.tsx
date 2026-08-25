"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { downloadExamPdf, getExam } from "@/lib/api/exams";
import { getSubjectLabel } from "@/lib/curriculum";
import { FormError } from "@/components/auth/FormFields";
import {
  DashboardPage,
  DashboardPanel,
  PageHero,
} from "@/components/dashboard/ui";
import {
  DIFFICULTY_LABELS,
  ExamError,
  STATUS_LABELS,
  TYPE_LABELS,
  type Exam,
} from "@/lib/exams/types";

export function ExamDetailWorkspace({ examId }: { examId: string }) {
  const [exam, setExam] = useState<Exam | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const next = await getExam(examId);
        if (!cancelled) setExam(next);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ExamError ? err.message : "بارگذاری آزمون ناموفق بود.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId]);

  async function handleDownload() {
    setDownloading(true);
    setError(null);
    try {
      const blob = await downloadExamPdf(examId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `novis-exam-${examId}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ExamError ? err.message : "دانلود PDF ناموفق بود.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <DashboardPage>
      <PageHero
        kicker="جزئیات آزمون"
        title={exam?.title ?? "آزمون"}
        description={
          exam
            ? `پایه ${exam.grade} · ${getSubjectLabel(exam.subject as never)}${
                exam.topic ? ` · ${exam.topic}` : ""
              }`
            : undefined
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/exams"
              className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-bold"
            >
              بازگشت
            </Link>
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={!exam || downloading}
              className="btn-primary inline-flex min-h-11 items-center gap-2 px-4 disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden />
              {downloading ? "در حال آماده‌سازی…" : "دانلود PDF"}
            </button>
          </div>
        }
      />

      <FormError message={error} />

      {loading ? (
        <DashboardPanel className="mt-4">
          <p className="text-sm text-muted-fg">در حال بارگذاری…</p>
        </DashboardPanel>
      ) : exam ? (
        <div className="mt-4 grid gap-3">
          <DashboardPanel>
            <p className="text-sm text-muted-fg">
              {exam.questionCount} سوال · {STATUS_LABELS[exam.status]}
              {exam.difficulty
                ? ` · ${DIFFICULTY_LABELS[exam.difficulty]}`
                : ""}
            </p>
          </DashboardPanel>
          {(exam.questions ?? []).map((link) => (
            <DashboardPanel key={link.id}>
              <p className="text-xs font-bold text-muted-fg">
                سوال {link.sortOrder} · {TYPE_LABELS[link.question.type]} ·{" "}
                {DIFFICULTY_LABELS[link.question.difficulty]} ·{" "}
                {link.points} نمره
              </p>
              <p className="mt-2 text-sm leading-7">{link.question.stem}</p>
              {link.question.choices ? (
                <ul className="mt-2 space-y-1 text-sm text-muted-fg">
                  {link.question.choices.map((choice) => (
                    <li key={choice.key}>
                      {choice.key}) {choice.text}
                      {link.question.correctKey === choice.key ? " ✓" : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
              {link.question.essayRubric ? (
                <p className="mt-2 text-xs leading-6 text-muted-fg">
                  راهنمای نمره: {link.question.essayRubric}
                </p>
              ) : null}
            </DashboardPanel>
          ))}
        </div>
      ) : null}
    </DashboardPage>
  );
}
