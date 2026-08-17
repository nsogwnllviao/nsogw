"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, CreditCard, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import {
  completeSandbox,
  getSubscription,
  listPlans,
  startCheckout,
} from "@/lib/api/billing";
import { fetchMyChildren } from "@/lib/api/profile";
import {
  BillingError,
  formatFaDate,
  formatToman,
  intervalLabel,
  PAID_DAILY_QUESTION_LIMIT,
  type BillingPlan,
  type BillingSubscription,
} from "@/lib/billing/types";
import type { User } from "@/lib/auth/types";
import { FormError } from "@/components/auth/FormFields";

export function BillingWorkspace() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromChat = searchParams.get("from") === "chat";

  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [subscription, setSubscription] = useState<BillingSubscription | null>(
    null,
  );
  const [children, setChildren] = useState<User[]>([]);
  const [studentId, setStudentId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isParent = user?.role === "parent";

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      let keepLoading = false;
      try {
        setLoading(true);
        setError(null);
        if (user.role === "parent") {
          const nextChildren = await fetchMyChildren();
          if (cancelled) return;
          setChildren(nextChildren);
          const selected =
            studentId && nextChildren.some((child) => child.id === studentId)
              ? studentId
              : (nextChildren[0]?.id ?? "");
          if (selected !== studentId) {
            keepLoading = true;
            setStudentId(selected);
            return;
          }
          if (!selected) {
            setPlans(await listPlans());
            if (!cancelled) setSubscription(null);
            return;
          }
          const [nextPlans, nextSubscription] = await Promise.all([
            listPlans(),
            getSubscription(selected),
          ]);
          if (cancelled) return;
          setPlans(nextPlans);
          setSubscription(nextSubscription);
          return;
        }

        const [nextPlans, nextSubscription] = await Promise.all([
          listPlans(),
          getSubscription(),
        ]);
        if (cancelled) return;
        setPlans(nextPlans);
        setSubscription(nextSubscription);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof BillingError
              ? err.message
              : "بارگذاری اشتراک ناموفق بود.",
          );
        }
      } finally {
        if (!cancelled && !keepLoading) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, studentId]);

  const active = subscription?.status === "active";
  const endsLabel = formatFaDate(subscription?.endsAt ?? null);

  const intro = useMemo(() => {
    if (isParent) {
      return "اشتراک برای فرزند لینک‌شده فعال می‌شود. پلن دانش‌آموز سقف پرسش روزانه را از ۱۰ به ۵۰ می‌رساند.";
    }
    return "پلن رایگان ۱۰ سوال در روز است. با اشتراک دانش‌آموز تا ۵۰ سوال در روز همان امروز ادامه دهید.";
  }, [isParent]);

  async function handleCheckout(plan: BillingPlan) {
    if (!user) return;
    if (isParent && !studentId) {
      setError("ابتدا یک فرزند را انتخاب کنید.");
      return;
    }
    setError(null);
    setPendingCode(plan.code);
    try {
      const checkout = await startCheckout({
        planCode: plan.code,
        studentId: isParent ? studentId : undefined,
      });
      if (checkout.provider === "fake") {
        const completed = await completeSandbox({
          paymentId: checkout.paymentId,
        });
        const params = new URLSearchParams({
          status: completed.status,
          planCode: completed.planCode,
        });
        if (fromChat) params.set("from", "chat");
        router.push(`/billing/result?${params.toString()}`);
        return;
      }
      window.location.assign(checkout.paymentUrl);
    } catch (err) {
      setError(err instanceof BillingError ? err.message : "پرداخت ناموفق بود.");
    } finally {
      setPendingCode(null);
    }
  }

  if (!user) return null;

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-10 sm:px-4">
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
          <div
            className="h-10 w-10 animate-spin rounded-full border-2 border-soft border-t-primary"
            role="status"
            aria-label="در حال بارگذاری اشتراک"
          />
          <p className="text-sm text-muted-fg">در حال آماده‌سازی پلن‌ها…</p>
        </div>
      </main>
    );
  }

  if (isParent && children.length === 0) {
    return (
      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-10 sm:px-4">
        <div className="rounded-[1.75rem] border border-border bg-surface/90 p-8 text-center shadow-[var(--shadow-lift)]">
          <p className="font-bold text-foreground">هنوز فرزندی به حساب شما متصل نیست.</p>
          <p className="mt-2 text-sm leading-7 text-muted-fg">
            کد دعوت دانش‌آموز را در پروفایل وارد کنید تا بتوانید اشتراک را برای او فعال کنید.
          </p>
          <Link href="/profile" className="btn-primary mt-6 inline-flex">
            پروفایل و کد دعوت
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-3 py-8 sm:px-4 sm:py-10">
      <section className="relative overflow-hidden rounded-[1.75rem] border border-border/80 bg-surface/90 p-6 shadow-[var(--shadow-lift)] sm:p-8">
        <div
          className="pointer-events-none absolute -start-16 -top-20 h-48 w-48 rounded-full bg-primary/15 blur-3xl"
          aria-hidden
        />
        <p className="text-sm font-semibold text-primary-deep">اشتراک دانش‌آموز</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          ارتقا سهمیه معلم هوشمند
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-fg sm:text-base">
          {intro}
        </p>

        {active && endsLabel ? (
          <p className="mt-4 inline-flex rounded-xl border border-primary/30 bg-soft/60 px-3 py-2 text-sm font-semibold text-primary-deep">
            اشتراک فعال تا {endsLabel} · {subscription?.dailyQuestionLimit} سوال در روز
          </p>
        ) : (
          <p className="mt-4 text-sm text-muted-fg">
            الان روی پلن رایگان هستید: ۱۰ سوال در روز.
          </p>
        )}

        {isParent && children.length > 0 ? (
          <label className="mt-6 block max-w-sm">
            <span className="mb-1.5 block text-sm font-semibold">فرزند</span>
            <select
              className="field-control"
              value={studentId}
              onChange={(event) => setStudentId(event.target.value)}
            >
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.profile.fullName || "دانش‌آموز"}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {error ? (
          <div className="mt-4">
            <FormError message={error} />
          </div>
        ) : null}
      </section>

      <ul className="mt-6 grid gap-4 lg:grid-cols-2">
        {plans.map((plan) => {
          const current = active && subscription?.planCode === plan.code;
          const pending = pendingCode === plan.code;
          return (
            <li
              key={plan.code}
              className="rounded-[1.75rem] border border-border/80 bg-surface/90 p-6 shadow-[var(--shadow-lift)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-primary-deep">
                    {intervalLabel(plan.interval)}
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold">{plan.nameFa}</h2>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-soft text-primary-deep">
                  {plan.interval === "yearly" ? (
                    <Sparkles className="h-4 w-4" aria-hidden />
                  ) : (
                    <CreditCard className="h-4 w-4" aria-hidden />
                  )}
                </span>
              </div>
              <p className="mt-4 text-2xl font-extrabold text-primary-deep">
                {formatToman(plan.amountToman)}
              </p>
              <ul className="mt-4 space-y-2 text-sm leading-7 text-muted-fg">
                <li className="flex items-start gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-primary-deep" aria-hidden />
                  {plan.dailyQuestionLimit} سوال در روز با معلم هوشمند
                  {plan.dailyQuestionLimit === PAID_DAILY_QUESTION_LIMIT
                    ? " (۵ برابر پلن رایگان)"
                    : ""}
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-primary-deep" aria-hidden />
                  پس از پرداخت، سهمیه همان روز افزایش می‌یابد
                </li>
              </ul>
              <button
                type="button"
                className="btn-primary mt-6 w-full disabled:cursor-not-allowed disabled:opacity-60"
                disabled={Boolean(pendingCode)}
                onClick={() => void handleCheckout(plan)}
              >
                {pending
                  ? "در حال انتقال…"
                  : current
                    ? "تمدید اشتراک"
                    : "پرداخت و فعال‌سازی"}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="mt-6 text-center text-sm text-muted-fg">
        <Link href={fromChat ? "/chat" : "/home"} className="font-semibold text-primary-deep hover:underline">
          {fromChat ? "بازگشت به گفتگو" : "بازگشت به خانه"}
        </Link>
      </p>
    </main>
  );
}
