"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { AuthError } from "@/lib/auth/types";
import { DEMO_CREDENTIALS } from "@/lib/auth/mock-auth";
import {
  Field,
  FormError,
  SubmitButton,
  TextInput,
} from "./FormFields";

function postAuthPath(completed: boolean, next?: string | null) {
  if (!completed) return "/profile";
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/home";
}

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await login({ email, password });
      router.replace(postAuthPath(session.user.profile.completed, next));
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "ورود ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role: "student" | "parent") {
    const creds = DEMO_CREDENTIALS[role];
    setEmail(creds.email);
    setPassword(creds.password);
    setError(null);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />

      <Field label="ایمیل">
        <TextInput
          type="email"
          name="email"
          autoComplete="email"
          dir="ltr"
          className="text-left"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </Field>

      <Field label="رمز عبور">
        <TextInput
          type="password"
          name="password"
          autoComplete="current-password"
          dir="ltr"
          className="text-left"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </Field>

      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="text-sm font-semibold text-primary-deep hover:underline"
        >
          فراموشی رمز عبور
        </Link>
      </div>

      <SubmitButton loading={loading}>ورود</SubmitButton>

      <div className="rounded-xl border border-dashed border-border bg-soft/40 p-3">
        <p className="text-xs font-medium text-muted-fg">حساب‌های نمایشی (داده ماک)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fillDemo("student")}
            className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-2 text-xs font-bold text-foreground transition hover:border-primary/40"
          >
            دانش‌آموز نمونه
          </button>
          <button
            type="button"
            onClick={() => fillDemo("parent")}
            className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-2 text-xs font-bold text-foreground transition hover:border-primary/40"
          >
            ولی نمونه
          </button>
        </div>
      </div>
    </form>
  );
}
