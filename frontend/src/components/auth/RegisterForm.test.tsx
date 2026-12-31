import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ register: mocks.register }),
}));

import { RegisterForm } from "./RegisterForm";
import * as FormFields from "./FormFields";

// The node test environment has no DOM to type into or submit (see
// FormFields.test.tsx), so this asserts what SSR proves about the rendered
// form — no role picker, both consents always present — and pins the submit
// wiring in the source. The payload itself is covered against the API in
// lib/api/auth.test.ts (registerApi posts role "student").
function readSource(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function render(): string {
  return renderToStaticMarkup(<RegisterForm />);
}

describe("RegisterForm student-only registration", () => {
  it("renders no role picker", () => {
    const html = render();

    expect(html).not.toContain("نقش شما");
    expect(html).not.toContain('role="radiogroup"');
    expect(html).not.toContain('role="radio"');
    expect(FormFields).not.toHaveProperty("RoleToggle");
  });

  it("always shows the parental consent alongside the terms consent", () => {
    const html = render();

    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    expect(html).toContain("ولی از ساخت این حساب مطلع است");
    expect(html).toContain("را خواندم و می‌پذیرم");
    // Both consents are required before the submit button enables.
    expect(html).toContain("برای ادامه باید هر دو مورد را تأیید کنید.");
    expect(html).toContain('aria-describedby="');
    // Consent labels stay 44px targets (ConsentCheckbox uses min-h-11).
    expect(html).toContain("min-h-11");
  });

  it("submits as a student with parental consent and redirects to /profile", () => {
    const source = readSource("./RegisterForm.tsx");

    expect(source).toContain('role: "student",');
    expect(source).toContain("parentalConsent: true,");
    expect(source).toContain('router.replace("/profile")');
    expect(source).not.toContain("RoleToggle");
    expect(source).not.toContain("isStaffRole");
    expect(source).not.toContain("[role, setRole]");
  });

  it("keeps the register page copy student-only", () => {
    const page = readSource("../../app/register/page.tsx");

    expect(page).toContain("ساخت حساب رایگان دانش‌آموز در Nowvis");
    expect(page).toContain("حساب دانش‌آموز بسازید");
    expect(page).not.toContain("دانش‌آموز یا ولی");
    expect(page).not.toContain("نقش خود را انتخاب کنید");
    expect(page).toContain("ثبت‌نام | Nowvis");
  });
});
