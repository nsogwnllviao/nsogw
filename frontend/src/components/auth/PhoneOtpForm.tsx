"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { requestPhoneOtpApi, verifyPhoneOtpApi } from "@/lib/api/auth";
import {
  isValidIranMobile,
  isValidOtpCode,
  normalizeDigits,
} from "@/lib/auth/phone-otp";
import { AuthError } from "@/lib/auth/types";
import {
  Field,
  FormError,
  FormSuccess,
  SubmitButton,
  TextInput,
} from "./FormFields";

function postAuthPath(completed: boolean, next?: string | null) {
  if (!completed) return "/profile";
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/home";
}

const RESEND_COUNTDOWN_SECONDS = 60;

export function PhoneOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [attempted, setAttempted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(
      () => setCountdown((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const normalizedPhone = normalizeDigits(phone);
  const normalizedCode = normalizeDigits(code);

  const phoneError = isValidIranMobile(normalizedPhone)
    ? undefined
    : "شماره موبایل را به‌درستی وارد کنید؛ مثلاً ۰۹۱۲۳۴۵۶۷۸۹.";
  const codeError = isValidOtpCode(normalizedCode)
    ? undefined
    : "کد تأیید را کامل وارد کنید (۶ رقم).";

  async function sendCode(): Promise<boolean> {
    await requestPhoneOtpApi(normalizedPhone);
    setSuccess("کد تأیید پیامک شد. کد ۶ رقمی را وارد کنید.");
    setCountdown(RESEND_COUNTDOWN_SECONDS);
    return true;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAttempted(true);

    if (step === "phone") {
      if (phoneError) return;
      setLoading(true);
      try {
        if (await sendCode()) {
          setStep("code");
          setCode("");
          setAttempted(false);
        }
      } catch (err) {
        setSuccess(null);
        setError(
          err instanceof AuthError
            ? err.message
            : "ارسال کد تأیید ناموفق بود. دوباره تلاش کنید.",
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (phoneError || codeError) return;
    setLoading(true);
    try {
      const session = await verifyPhoneOtpApi(normalizedPhone, normalizedCode);
      router.replace(postAuthPath(session.user.profile.completed, next));
    } catch (err) {
      setError(
        err instanceof AuthError
          ? err.message
          : "ورود ناموفق بود. دوباره تلاش کنید.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    setError(null);
    setAttempted(false);
    if (phoneError) {
      setAttempted(true);
      return;
    }
    setLoading(true);
    try {
      await sendCode();
    } catch (err) {
      setSuccess(null);
      setError(
        err instanceof AuthError
          ? err.message
          : "ارسال کد تأیید ناموفق بود. دوباره تلاش کنید.",
      );
    } finally {
      setLoading(false);
    }
  }

  function onChangeNumber() {
    setStep("phone");
    setCode("");
    setError(null);
    setSuccess(null);
    setAttempted(false);
    setCountdown(0);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <FormSuccess message={success} />

      {step === "phone" ? (
        <Field
          label="شماره موبایل"
          error={attempted ? phoneError : undefined}
          hint="کد تأیید به این شماره پیامک می‌شود."
        >
          <TextInput
            type="tel"
            name="phone"
            autoComplete="tel"
            dir="ltr"
            className="text-left"
            inputMode="tel"
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
            value={phone}
            onChange={(e) => setPhone(normalizeDigits(e.target.value))}
            required
          />
        </Field>
      ) : (
        <>
          <p className="text-sm leading-7 text-muted-fg">
            کد تأیید به شمارهٔ{" "}
            <span dir="ltr" className="font-semibold text-foreground">
              {normalizedPhone}
            </span>{" "}
            پیامک شد.
          </p>

          <Field
            label="کد تأیید"
            error={attempted ? codeError : undefined}
          >
            <TextInput
              type="text"
              name="code"
              autoComplete="one-time-code"
              dir="ltr"
              className="text-left"
              inputMode="numeric"
              placeholder="۱۲۳۴۵۶"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(normalizeDigits(e.target.value))}
              required
            />
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-secondary min-h-11"
              disabled={countdown > 0 || loading}
              onClick={() => void onResend()}
            >
              {countdown > 0
                ? `ارسال دوباره تا ${countdown} ثانیه دیگر`
                : "ارسال دوبارهٔ کد"}
            </button>
            <button
              type="button"
              className="btn-secondary min-h-11"
              onClick={onChangeNumber}
            >
              تغییر شماره
            </button>
          </div>
        </>
      )}

      <SubmitButton loading={loading}>
        {step === "phone" ? "ارسال کد تأیید" : "تأیید و ورود"}
      </SubmitButton>
    </form>
  );
}
