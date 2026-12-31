import { describe, expect, it } from "vitest";
import {
  buildRootCausePrompt,
  pickWeakTopics,
  shouldShowTutorCta,
  type AnalyticsTopic,
} from "./learning-path";

function topic(
  overrides: Partial<AnalyticsTopic> & { topic: string },
): AnalyticsTopic {
  return { correctRate: 50, answered: 5, ...overrides };
}

describe("pickWeakTopics", () => {
  it("filters out topics answered fewer than 3 times", () => {
    const picked = pickWeakTopics([
      topic({ topic: "کم‌پاسخ", correctRate: 0, answered: 2 }),
      topic({ topic: "مرزی", correctRate: 90, answered: 3 }),
    ]);

    expect(picked.map((item) => item.topic)).toEqual(["مرزی"]);
  });

  it("sorts by correctRate ascending, then answered descending", () => {
    const picked = pickWeakTopics([
      topic({ topic: "د", correctRate: 40, answered: 4 }),
      topic({ topic: "الف", correctRate: 20, answered: 3 }),
      topic({ topic: "ب", correctRate: 40, answered: 9 }),
    ]);

    expect(picked.map((item) => item.topic)).toEqual(["الف", "ب", "د"]);
  });

  it("breaks remaining ties by topic ascending in code-unit order", () => {
    // Code-unit order puts "Zebra" (Z=90) before "apple" (a=97); a
    // locale-aware ordering would reverse them.
    const picked = pickWeakTopics([
      topic({ topic: "apple", correctRate: 30, answered: 5 }),
      topic({ topic: "Zebra", correctRate: 30, answered: 5 }),
    ]);

    expect(picked.map((item) => item.topic)).toEqual(["Zebra", "apple"]);
  });

  it("caps the result at 3 topics", () => {
    const picked = pickWeakTopics([
      topic({ topic: "۱", correctRate: 10, answered: 5 }),
      topic({ topic: "۲", correctRate: 20, answered: 5 }),
      topic({ topic: "۳", correctRate: 30, answered: 5 }),
      topic({ topic: "۴", correctRate: 40, answered: 5 }),
    ]);

    expect(picked.map((item) => item.topic)).toEqual(["۱", "۲", "۳"]);
  });

  it("returns an empty list for empty or missing input", () => {
    expect(pickWeakTopics([])).toEqual([]);
    expect(pickWeakTopics(undefined)).toEqual([]);
    expect(pickWeakTopics(null)).toEqual([]);
  });

  it("does not mutate the input array", () => {
    const input = [
      topic({ topic: "ب", correctRate: 40, answered: 5 }),
      topic({ topic: "الف", correctRate: 10, answered: 5 }),
    ];

    pickWeakTopics(input);

    expect(input.map((item) => item.topic)).toEqual(["ب", "الف"]);
  });
});

describe("buildRootCausePrompt", () => {
  it("includes topic, subject, correct rate and misconceptions", () => {
    const prompt = buildRootCausePrompt({
      topic: "کسرها",
      subject: "math",
      correctRate: 40,
      misconceptions: ["جمع کسرها با مخرج مشترک"],
    });

    expect(prompt).toContain("کسرها");
    expect(prompt).toContain("math");
    expect(prompt).toContain("40%");
    expect(prompt).toContain("جمع کسرها با مخرج مشترک");
  });

  it("instructs the tutor to find the root cause via textbook search, Socratically", () => {
    const prompt = buildRootCausePrompt({
      topic: "کسرها",
      correctRate: 40,
    });

    expect(prompt).toContain("علت ریشه‌ای");
    expect(prompt).toContain("جست‌وجو در کتاب درسی");
    expect(prompt).toContain("سقراطی");
  });

  it("omits the subject clause when the topic has no subject", () => {
    const withSubject = buildRootCausePrompt({
      topic: "کسرها",
      subject: "math",
      correctRate: 40,
    });
    const withoutSubject = buildRootCausePrompt({
      topic: "کسرها",
      subject: null,
      correctRate: 40,
    });

    expect(withSubject).toContain("از درس «math»");
    expect(withoutSubject).not.toContain("از درس");
    expect(withoutSubject).not.toContain("null");
    expect(withoutSubject).not.toContain("undefined");
  });

  it("tolerates a missing or empty misconceptions list", () => {
    const prompt = buildRootCausePrompt({
      topic: "کسرها",
      correctRate: 40,
      misconceptions: [],
    });

    expect(prompt).toContain("کسرها");
    expect(prompt).not.toContain("اشتباه‌های رایج من در این مبحث: .");
  });
});

describe("shouldShowTutorCta", () => {
  it("is true only for students", () => {
    expect(shouldShowTutorCta("student")).toBe(true);
    expect(shouldShowTutorCta("parent")).toBe(false);
    expect(shouldShowTutorCta("teacher")).toBe(false);
    expect(shouldShowTutorCta("school_admin")).toBe(false);
    expect(shouldShowTutorCta(undefined)).toBe(false);
    expect(shouldShowTutorCta(null)).toBe(false);
    expect(shouldShowTutorCta("")).toBe(false);
  });
});
