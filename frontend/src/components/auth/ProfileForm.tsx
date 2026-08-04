"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import {
  AuthError,
  GRADES,
  SUBJECTS,
  type Grade,
  type SubjectId,
} from "@/lib/auth/types";
import {
  Field,
  FormError,
  FormSuccess,
  SubmitButton,
  TextInput,
} from "./FormFields";

export function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const router = useRouter();

  const initial = useMemo(
    () => ({
      fullName: user?.profile.fullName ?? "",
      phone: user?.profile.phone ?? "",
      grade: user?.profile.grade,
      subjects: user?.profile.subjects ?? [],
      childInviteCode: user?.profile.childInviteCode ?? "",
    }),
    [user],
  );

  const [fullName, setFullName] = useState(initial.fullName);
  const [phone, setPhone] = useState(initial.phone);
  const [grade, setGrade] = useState<Grade | undefined>(initial.grade);
  const [subjects, setSubjects] = useState<SubjectId[]>(initial.subjects);
  const [childInviteCode, setChildInviteCode] = useState(initial.childInviteCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!user) return null;

  const isStudent = user.role === "student";
  const isFirstSetup = !user.profile.completed;

  function toggleSubject(id: SubjectId) {
    setSubjects((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      await updateProfile({
        fullName,
        phone,
        grade,
        subjects,
        childInviteCode,
      });
      setSuccess("پروفایل ذخیره شد.");
      router.replace("/home");
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "ذخیره پروفایل ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <FormSuccess message={success} />

      <div className="rounded-xl border border-border bg-soft/50 px-3.5 py-3 text-sm text-muted-fg">
        نقش:{" "}
        <span className="font-bold text-foreground">
          {isStudent ? "دانش‌آموز" : "ولی"}
        </span>
        {" · "}
        {user.email}
      </div>

      <Field label="نام و نام خانوادگی">
        <TextInput
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </Field>

      <Field label="شماره موبایل" hint="اختیاری — برای اعلان‌ها">
        <TextInput
          name="phone"
          type="tel"
          inputMode="tel"
          dir="ltr"
          className="text-left"
          placeholder="0912…"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </Field>

      {isStudent ? (
        <>
          <Field label="پایه تحصیلی">
            <select
              name="grade"
              value={grade ?? ""}
              onChange={(e) =>
                setGrade(e.target.value ? (Number(e.target.value) as Grade) : undefined)
              }
              className="min-h-12 w-full cursor-pointer rounded-xl border border-border bg-white px-3.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              required
            >
              <option value="" disabled>
                انتخاب پایه
              </option>
              {GRADES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-foreground">
              دروس مورد تمرکز
            </legend>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((subject) => {
                const selected = subjects.includes(subject.id);
                return (
                  <button
                    key={subject.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleSubject(subject.id)}
                    className={`min-h-11 cursor-pointer rounded-xl border px-3.5 text-sm font-bold transition ${
                      selected
                        ? "border-primary bg-soft text-primary-deep"
                        : "border-border bg-white text-muted-fg hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {subject.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </>
      ) : (
        <Field
          label="کد دعوت فرزند"
          hint="کد را از حساب دانش‌آموز بگیرید — در نسخه ماک هر کد ۴+ کاراکتری پذیرفته می‌شود."
        >
          <TextInput
            name="childInviteCode"
            dir="ltr"
            className="text-left font-mono tracking-wider"
            placeholder="NOVIS-XXXX"
            value={childInviteCode}
            onChange={(e) => setChildInviteCode(e.target.value.toUpperCase())}
            required
          />
        </Field>
      )}

      <SubmitButton loading={loading}>
        {isFirstSetup ? "تکمیل پروفایل و ادامه" : "ذخیره تغییرات"}
      </SubmitButton>
    </form>
  );
}
