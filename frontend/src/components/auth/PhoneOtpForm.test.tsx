import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requestPhoneOtpApi: vi.fn(),
  verifyPhoneOtpApi: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock("@/lib/api/auth", () => ({
  requestPhoneOtpApi: mocks.requestPhoneOtpApi,
  verifyPhoneOtpApi: mocks.verifyPhoneOtpApi,
}));

import { PhoneOtpForm } from "./PhoneOtpForm";

// The node test environment has no DOM to type into or submit (see
// FormFields.test.tsx), so this asserts what SSR proves about the initial
// phone step and pins the code-step wiring (normalization, countdown,
// navigation) in the source. Payload normalization is covered against the
// API in lib/api/auth.test.ts and the digit rules in lib/auth/phone-otp.test.ts.
function readSource(): string {
  return readFileSync(
    fileURLToPath(new URL("./PhoneOtpForm.tsx", import.meta.url)),
    "utf8",
  );
}

describe("PhoneOtpForm", () => {
  it("renders the phone step first, without the code field", () => {
    const html = renderToStaticMarkup(<PhoneOtpForm />);

    expect(html).toContain("شماره موبایل");
    expect(html).toContain("ارسال کد تأیید");
    expect(html).toContain('type="tel"');
    expect(html).toContain('name="phone"');
    expect(html).not.toContain('name="code"');
    expect(html).not.toContain("one-time-code");
  });

  it("normalizes digits before calling the API and validates with the util", () => {
    const source = readSource();

    expect(source).toContain("setPhone(normalizeDigits(e.target.value))");
    expect(source).toContain("setCode(normalizeDigits(e.target.value))");
    expect(source).toContain("requestPhoneOtpApi(normalizedPhone)");
    expect(source).toContain(
      "verifyPhoneOtpApi(normalizedPhone, normalizedCode)",
    );
    expect(source).toContain("isValidIranMobile(normalizedPhone)");
    expect(source).toContain("isValidOtpCode(normalizedCode)");
    expect(source).toContain("شماره موبایل را به‌درستی وارد کنید");
    expect(source).toContain("کد تأیید را کامل وارد کنید (۶ رقم)");
  });

  it("uses a numeric one-time-code input in the code step", () => {
    const source = readSource();

    expect(source).toContain('autoComplete="one-time-code"');
    expect(source).toContain('inputMode="numeric"');
    expect(source).toContain('label="کد تأیید"');
  });

  it("disables resend for a 60s countdown with Persian countdown text", () => {
    const source = readSource();

    expect(source).toContain("RESEND_COUNTDOWN_SECONDS = 60");
    expect(source).toContain("setCountdown(RESEND_COUNTDOWN_SECONDS)");
    expect(source).toContain("disabled={countdown > 0 || loading}");
    expect(source).toContain("ارسال دوباره تا ${countdown} ثانیه دیگر");
    expect(source).toContain("ارسال دوبارهٔ کد");
    // Resend/change-number buttons stay 44px targets.
    expect(source).toContain('className="btn-secondary min-h-11"');
  });

  it("navigates exactly like LoginForm after a successful verify", () => {
    const source = readSource();

    expect(source).toContain(
      "router.replace(postAuthPath(session.user.profile.completed, next))",
    );
    expect(source).toContain('if (!completed) return "/profile"');
    expect(source).toContain('return "/home"');
  });
});
