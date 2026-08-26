"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { AuthError, isStaffRole, type UserRole } from "@/lib/auth/types";
import {
  Field,
  FormError,
  RoleToggle,
  SubmitButton,
  TextInput,
} from "./FormFields";

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();

  const [role, setRole] = useState<UserRole>("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({ role, fullName, email, password });
      const next = isStaffRole(role) ? "/home" : "/profile";
      router.replace(next);
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "ثبت‌نام ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />

      <RoleToggle value={role} onChange={setRole} />

      <Field label="نام و نام خانوادگی">
        <TextInput
          name="fullName"
          autoComplete="name"
          placeholder="مثلاً آوا محمدی"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </Field>

      <Field
        label="ایمیل"
        hint="لینک تأیید به این نشانی می‌آید. تا تأیید، خرید اشتراک ممکن نیست."
      >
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

      <Field label="رمز عبور" hint="حداقل ۸ کاراکتر">
        <TextInput
          type="password"
          name="password"
          autoComplete="new-password"
          dir="ltr"
          className="text-left"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
      </Field>

      <SubmitButton loading={loading}>ساخت حساب</SubmitButton>
    </form>
  );
}
