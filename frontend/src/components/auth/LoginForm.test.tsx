import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  replace: vi.fn(),
  requestPhoneOtpApi: vi.fn(),
  verifyPhoneOtpApi: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ login: mocks.login }),
}));

vi.mock("@/lib/api/auth", () => ({
  requestPhoneOtpApi: mocks.requestPhoneOtpApi,
  verifyPhoneOtpApi: mocks.verifyPhoneOtpApi,
}));

import { LoginForm } from "./LoginForm";

// The node test environment has no DOM to click with (see
// FormFields.test.tsx), so this asserts the default email mode from SSR and
// pins the mode toggle / phone-mode rendering in the source.
function readSource(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

describe("LoginForm mode toggle", () => {
  it("defaults to email mode with both toggle buttons present", () => {
    const html = renderToStaticMarkup(<LoginForm />);

    expect(html).toContain("ورود با ایمیل");
    expect(html).toContain("ورود با موبایل/پیامک");
    // Email pressed by default, phone not pressed; toggle buttons are 44px.
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("min-h-11");
    // The unchanged email form renders; the phone form does not (yet).
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
    expect(html).toContain("فراموشی رمز عبور");
    expect(html).not.toContain('name="phone"');
  });

  it("renders PhoneOtpForm in phone mode and resets errors on switch", () => {
    const source = readSource("./LoginForm.tsx");

    expect(source).toContain('useState<"email" | "phone">("email")');
    expect(source).toContain("aria-pressed={mode === \"email\"}");
    expect(source).toContain("aria-pressed={mode === \"phone\"}");
    expect(source).toContain('<PhoneOtpForm />');
    expect(source).toContain("function switchMode");
    expect(source).toContain("setError(null);");
    expect(source).toContain("setAttempted(false);");
  });

  it("keeps the login page subtitle covering both ways in", () => {
    const page = readSource("../../app/login/page.tsx");

    expect(page).toContain(
      "با ایمیل و رمز عبور یا با شماره موبایل و کد پیامکی وارد شوید.",
    );
  });
});
