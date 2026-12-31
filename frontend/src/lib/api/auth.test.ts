import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  writeSession: vi.fn(),
  tokensToSession: vi.fn(
    (payload: {
      accessToken: string;
      refreshToken: string;
      expiresAt: number;
      user: unknown;
    }) => ({
      token: payload.accessToken,
      refreshToken: payload.refreshToken,
      expiresAt: payload.expiresAt,
      user: payload.user,
    }),
  ),
}));

type ApiErrorShape = {
  response?: { data?: { code?: string; message?: string } };
  code?: string;
};

vi.mock("@/lib/api/client", () => ({
  api: { post: mocks.post },
  getApiErrorCode: (error: unknown) =>
    (error as ApiErrorShape)?.response?.data?.code ??
    (error as ApiErrorShape)?.code,
  getApiErrorMessage: (error: unknown) =>
    (error as ApiErrorShape)?.response?.data?.message,
  tokensToSession: mocks.tokensToSession,
}));

vi.mock("@/lib/auth/storage", () => ({
  readSession: () => ({ refreshToken: "refresh-1" }),
  writeSession: mocks.writeSession,
}));

import {
  logoutApi,
  registerApi,
  requestPhoneOtpApi,
  verifyPhoneOtpApi,
} from "./auth";
import { AuthError } from "@/lib/auth/types";

describe("logoutApi (#42)", () => {
  beforeEach(() => {
    mocks.post.mockReset();
  });

  it("resolves when the server revokes the refresh token", async () => {
    mocks.post.mockResolvedValueOnce({ data: { ok: true } });

    await expect(logoutApi()).resolves.toBeUndefined();
    expect(mocks.post).toHaveBeenCalledWith("/auth/logout", {
      refreshToken: "refresh-1",
    });
  });

  it("rejects with the retry hint when the revoke request fails", async () => {
    mocks.post.mockRejectedValue(new Error("network down"));

    const caught = await logoutApi().catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(AuthError);
    expect((caught as Error).message).toBe(
      "خروج از حساب ناموفق بود. دوباره تلاش کنید.",
    );
  });

  it("posts student registration with terms and parental consent", async () => {
    mocks.post.mockResolvedValueOnce({ data: {} });

    await registerApi({
      role: "student",
      fullName: "  آوا محمدی  ",
      email: "  Student@Example.COM  ",
      password: "password-123",
      acceptedTerms: true,
      parentalConsent: true,
    });

    expect(mocks.post).toHaveBeenCalledWith("/auth/register", {
      email: "student@example.com",
      password: "password-123",
      fullName: "آوا محمدی",
      role: "student",
      acceptedTerms: true,
      parentalConsent: true,
    });
  });
});

describe("phone OTP api", () => {
  beforeEach(() => {
    mocks.post.mockReset();
    mocks.writeSession.mockReset();
  });

  function apiError(code: string) {
    return { response: { status: 400, data: { code, message: "backend" } } };
  }

  it("requestPhoneOtpApi posts the phone with Latin digits only", async () => {
    mocks.post.mockResolvedValueOnce({ data: { ok: true } });

    await expect(requestPhoneOtpApi("۰۹۱۲ ۳۴۵۶۷۸۹")).resolves.toEqual({
      ok: true,
    });
    expect(mocks.post).toHaveBeenCalledWith("/auth/phone/request", {
      phone: "09123456789",
    });
  });

  it("verifyPhoneOtpApi posts normalized phone/code and persists the session", async () => {
    const user = { id: "u1" };
    mocks.post.mockResolvedValueOnce({
      data: {
        accessToken: "access-2",
        refreshToken: "refresh-2",
        expiresAt: 123,
        user,
      },
    });

    const session = await verifyPhoneOtpApi("٠٩١٢٣٤٥٦٧٨٩", "۱۲۳۴۵۶");

    expect(mocks.post).toHaveBeenCalledWith("/auth/phone/verify", {
      phone: "09123456789",
      code: "123456",
    });
    expect(session).toEqual({
      token: "access-2",
      refreshToken: "refresh-2",
      expiresAt: 123,
      user,
    });
    // Same persistAuth path as loginApi/registerApi.
    expect(mocks.writeSession).toHaveBeenCalledWith(session);
  });

  it.each([
    ["OTP_INVALID", "کد واردشده درست نیست یا منقضی شده است."],
    [
      "SMS_NOT_CONFIGURED",
      "ورود با پیامک فعلاً در دسترس نیست؛ با ایمیل وارد شوید.",
    ],
    [
      "SMS_SEND_FAILED",
      "ورود با پیامک فعلاً در دسترس نیست؛ با ایمیل وارد شوید.",
    ],
    [
      "TOO_MANY_ATTEMPTS",
      "تلاش‌های زیادی انجام داده‌اید؛ کمی بعد دوباره تلاش کنید.",
    ],
    ["INACTIVE_ACCOUNT", "این حساب غیرفعال است."],
  ])("maps %s to its Persian message", async (code, message) => {
    mocks.post.mockRejectedValueOnce(apiError(code));

    const caught = await verifyPhoneOtpApi("09123456789", "123456").catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(AuthError);
    expect((caught as AuthError).code).toBe(code);
    expect((caught as Error).message).toBe(message);
  });

  it("maps request failures through the same Persian messages", async () => {
    mocks.post.mockRejectedValueOnce(apiError("SMS_NOT_CONFIGURED"));

    const caught = await requestPhoneOtpApi("09123456789").catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(AuthError);
    expect((caught as AuthError).code).toBe("SMS_NOT_CONFIGURED");
    expect((caught as Error).message).toBe(
      "ورود با پیامک فعلاً در دسترس نیست؛ با ایمیل وارد شوید.",
    );
  });
});
