"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
};

export function Field({ label, error, hint, children }: FieldProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-foreground">{label}</span>
      {children}
      {hint && !error ? <span className="mt-1.5 block text-xs text-muted-fg">{hint}</span> : null}
      {error ? (
        <span className="mt-1.5 block text-xs font-medium text-red-600" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

export function TextInput({ invalid, className = "", ...props }: InputProps) {
  return (
    <input
      className={`min-h-12 w-full rounded-xl border bg-white px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-fg/70 focus:border-primary focus:ring-2 focus:ring-primary/20 ${
        invalid ? "border-red-400" : "border-border"
      } ${className}`}
      {...props}
    />
  );
}

type SubmitButtonProps = {
  loading?: boolean;
  children: ReactNode;
  className?: string;
};

export function SubmitButton({ loading, children, className = "" }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={loading}
      className={`btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-70 ${className}`}
    >
      {loading ? "لطفاً صبر کنید…" : children}
    </button>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
      role="alert"
    >
      {message}
    </div>
  );
}

export function FormSuccess({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-3 text-sm text-primary-deep"
      role="status"
    >
      {message}
    </div>
  );
}

type RoleToggleProps = {
  value: "student" | "parent";
  onChange: (value: "student" | "parent") => void;
};

export function RoleToggle({ value, onChange }: RoleToggleProps) {
  const id = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-foreground">نقش شما</legend>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby={id}>
        <span id={id} className="sr-only">
          نقش شما
        </span>
        {(
          [
            { id: "student", label: "دانش‌آموز" },
            { id: "parent", label: "ولی" },
          ] as const
        ).map((role) => {
          const selected = value === role.id;
          return (
            <button
              key={role.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(role.id)}
              className={`min-h-12 cursor-pointer rounded-xl border px-3 text-sm font-bold transition ${
                selected
                  ? "border-primary bg-soft text-primary-deep shadow-sm"
                  : "border-border bg-white text-muted-fg hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {role.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
