import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  status: "unauthenticated" as "loading" | "authenticated" | "unauthenticated",
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({ status: authState.status }),
}));
vi.mock("next/font/local", () => ({
  default: () => ({ variable: "", className: "" }),
}));
vi.mock("./providers", () => ({
  Providers: ({ children }: { children: React.ReactNode }) => children,
}));

import NotFound, { metadata } from "./not-found";
import { metadata as rootMetadata } from "./layout";

describe("root not-found (#43)", () => {
  it("renders Persian copy with public exits for a guest", () => {
    authState.status = "unauthenticated";
    const html = renderToStaticMarkup(<NotFound />);

    expect(html).toContain("این صفحه پیدا نشد");
    expect(html).toContain('href="/"');
    expect(html).toContain("بازگشت به صفحهٔ اصلی");
    expect(html).toContain('href="/login"');
    expect(html).toContain("ورود به حساب");
  });

  it("sets the Persian page title", () => {
    expect(metadata.title).toBe("پیدا نشد | Nowvis");
  });
});

describe("root layout brand", () => {
  it("uses the Latin brand name only in the root title", () => {
    expect(rootMetadata.title).toBe("Nowvis — یادگیری هوشمند مطابق کتاب درسی");
  });
});

describe("root 404 actions (#211)", () => {
  it("never sends a guest to AuthGuard-protected routes", () => {
    authState.status = "unauthenticated";
    const html = renderToStaticMarkup(<NotFound />);

    expect(html).not.toContain('href="/home"');
    expect(html).not.toContain('href="/exams"');
  });

  it("offers the dashboard to an authenticated user", () => {
    authState.status = "authenticated";
    const html = renderToStaticMarkup(<NotFound />);

    expect(html).toContain('href="/"');
    expect(html).toContain('href="/home"');
    expect(html).toContain("بازگشت به داشبورد");
    expect(html).not.toContain('href="/login"');
  });
});
