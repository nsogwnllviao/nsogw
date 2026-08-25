"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { fetchMyChildren } from "@/lib/api/profile";
import { deleteExam, getExamQuota, listExams } from "@/lib/api/exams";
import { getSubjectLabel } from "@/lib/curriculum";
import type { User } from "@/lib/auth/types";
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
  canManageQuestionBank,
  type Exam,
  type ExamQuota,
} from "@/lib/exams/types";

export function ExamsWorkspace() {
  const { user } = useAuth();
  const [children, setChildren] = useState<User[]>([]);
  const [childrenReady, setChildrenReady] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [items, setItems] = useState<Exam[]>([]);
  const [quota, setQuota] = useState<ExamQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isParent = user?.role === "parent";

  useEffect(() => {
    if (!user) return;
    if (user.role !== "parent") return;
    let cancelled = false;
    void fetchMyChildren()
      .then((next) => {
        if (cancelled) return;
        setChildren(next);
        setStudentId((current) =>
          current && next.some((child) => child.id === current)
            ? current
            : (next[0]?.id ?? ""),
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ExamError ? err.message : "بارگذاری فرزندان ناموفق بود.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setChildrenReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (isParent && !studentId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [examItems, examQuota] = await Promise.all([
          listExams(isParent ? { studentId } : {}),
          getExamQuota(),
        ]);
        if (cancelled) return;
        setItems(examItems);
        setQuota(examQuota);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ExamError ? err.message : "بارگذاری آزمون‌ها ناموفق بود.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, isParent, studentId]);

  async function handleDelete(id: string) {
    try {
      await deleteExam(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      const nextQuota = await getExamQuota();
      setQuota(nextQuota);
    } catch (err) {
      setError(err instanceof ExamError ? err.message : "حذف آزمون ناموفق بود.");
    }
  }

  const quotaLabel = quota?.unlimited
    ? "بدون سقف"
    : quota
      ? `${quota.used} از ${quota.limit} در ماه ${quota.month}`
      : "—";
  const showLoading = isParent && !childrenReady ? true : loading;

  if (isParent && childrenReady && children.length === 0) {
    return (
      <DashboardPage>
        <DashboardPanel padding="p-8" className="mx-auto max-w-lg text-center">
          <p className="font-bold">هنوز فرزندی به حساب شما متصل نیست.</p>
          <p className="mt-2 text-sm leading-7 text-muted-fg">
            کد دعوت دانش‌آموز را در پروفایل وارد کنید تا بتوانید آزمون بسازید.
          </p>
          <Link href="/profile" className="btn-primary mt-5 inline-flex">
            پروفایل و کد دعوت
          </Link>
        </DashboardPanel>
      </DashboardPage>
    );
  }

  return (
    <DashboardPage>
      <PageHero
        kicker="آزمون‌ساز هوشمند"
        title="آرشیو آزمون‌ها"
        description="از بانک سوال چندگزینه‌ای و تشریحی، آزمون بسازید و PDF بگیرید."
        action={
          <div className="flex flex-wrap gap-2">
            {canManageQuestionBank(user?.role) ? (
              <Link
                href="/question-bank"
                className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-bold"
              >
                بانک سوال
              </Link>
            ) : null}
            <Link
              href="/exams/new"
              className="btn-primary inline-flex min-h-11 items-center gap-2 px-4"
            >
              <Plus className="h-4 w-4" aria-hidden />
              ساخت آزمون
            </Link>
          </div>
        }
        meta={
          <span className="rounded-xl border border-border bg-soft/50 px-3 py-2 text-xs font-bold text-muted-fg">
            سهمیه: {quotaLabel}
          </span>
        }
      />

      {isParent ? (
        <DashboardPanel className="mt-4" padding="p-3">
          <label className="block text-sm font-semibold">
            فرزند
            <select
              className="field-control mt-1.5"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            >
              {children.length === 0 ? (
                <option value="">فرزندی متصل نیست</option>
              ) : (
                children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.profile.fullName || child.email}
                  </option>
                ))
              )}
            </select>
          </label>
        </DashboardPanel>
      ) : null}

      <FormError message={error} />

      <div className="mt-4 grid gap-3">
        {showLoading ? (
          <DashboardPanel>
            <p className="text-sm text-muted-fg">در حال بارگذاری…</p>
          </DashboardPanel>
        ) : items.length === 0 ? (
          <DashboardPanel>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-soft text-primary-deep">
                <ClipboardList className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <h2 className="font-extrabold">هنوز آزمونی ندارید</h2>
                <p className="mt-1 text-sm leading-7 text-muted-fg">
                  با انتخاب از بانک سوال یا تولید خودکار، اولین آزمون را بسازید.
                </p>
              </div>
            </div>
          </DashboardPanel>
        ) : (
          items.map((exam) => (
            <DashboardPanel key={exam.id} padding="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/exams/${exam.id}`}
                    className="text-base font-extrabold text-foreground hover:text-primary-deep"
                  >
                    {exam.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted-fg">
                    پایه {exam.grade} · {getSubjectLabel(exam.subject as never)}
                    {exam.topic ? ` · ${exam.topic}` : ""}
                    {exam.difficulty
                      ? ` · ${DIFFICULTY_LABELS[exam.difficulty]}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-muted-fg">
                    {exam.questionCount} سوال · {STATUS_LABELS[exam.status]}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/exams/${exam.id}`}
                    className="inline-flex min-h-10 items-center rounded-xl border border-border px-3 text-sm font-bold"
                  >
                    جزئیات
                  </Link>
                  <button
                    type="button"
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-border text-muted-fg hover:text-red-600"
                    aria-label="حذف آزمون"
                    onClick={() => void handleDelete(exam.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </DashboardPanel>
          ))
        )}
      </div>
    </DashboardPage>
  );
}
