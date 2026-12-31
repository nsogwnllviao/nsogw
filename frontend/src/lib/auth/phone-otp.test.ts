import { describe, expect, it } from "vitest";
import {
  isValidIranMobile,
  isValidOtpCode,
  normalizeDigits,
} from "./phone-otp";

describe("normalizeDigits", () => {
  it("converts Persian digits to Latin", () => {
    expect(normalizeDigits("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
    expect(normalizeDigits("۱۲۳۴۵۶")).toBe("123456");
  });

  it("converts Arabic-Indic digits to Latin", () => {
    expect(normalizeDigits("٠٩١٢٣٤٥٦٧٨٩")).toBe("09123456789");
    expect(normalizeDigits("١٢٣٤٥٦")).toBe("123456");
  });

  it("handles mixed scripts and strips spaces", () => {
    expect(normalizeDigits(" ۰9١۲۳ 456 ")).toBe("09123456");
    expect(normalizeDigits("0912 345 6789")).toBe("09123456789");
  });

  it("leaves Latin digits and other characters untouched for validation", () => {
    expect(normalizeDigits("09123456789")).toBe("09123456789");
    expect(normalizeDigits("09a12")).toBe("09a12");
    expect(normalizeDigits("")).toBe("");
  });
});

describe("isValidIranMobile", () => {
  it.each(["09123456789", "۰۹۱۲۳۴۵۶۷۸۹", "٠٩١٢٣٤٥٦٧٨٩", "0912 345 6789"])(
    "accepts %s",
    (value) => {
      expect(isValidIranMobile(value)).toBe(true);
    },
  );

  it.each([
    "",
    "0912345678",
    "091234567890",
    "08123456789",
    "19123456789",
    "+989123456789",
    "0912345678a",
  ])("rejects %s", (value) => {
    expect(isValidIranMobile(value)).toBe(false);
  });
});

describe("isValidOtpCode", () => {
  it.each(["123456", "۱۲۳۴۵۶", "١٢٣٤٥٦", "12 34 56"])("accepts %s", (value) => {
    expect(isValidOtpCode(value)).toBe(true);
  });

  it.each(["", "12345", "1234567", "12345a", "abcdef"])("rejects %s", (value) => {
    expect(isValidOtpCode(value)).toBe(false);
  });
});
