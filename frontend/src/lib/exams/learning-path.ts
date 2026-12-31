import type { StudentExamAnalytics } from "./types";

/** One student-analytics topic row (WS3 adds `subject`/`misconceptions`). */
export type AnalyticsTopic = StudentExamAnalytics["topics"][number];

const MIN_ANSWERED = 3;
const MAX_WEAK_TOPICS = 3;

/**
 * Weakest topics for the «مسیر جبران» panel: only topics with at least
 * MIN_ANSWERED answered questions count as evidence, ordered by
 * correctRate ascending, then answered descending, then topic ascending
 * (code-unit order, so the result is locale-independent and deterministic).
 * Returns at most MAX_WEAK_TOPICS rows and never mutates the input.
 */
export function pickWeakTopics(
  topics: readonly AnalyticsTopic[] | null | undefined,
): AnalyticsTopic[] {
  if (!topics) return [];
  return topics
    .filter((topic) => topic.answered >= MIN_ANSWERED)
    .sort((a, b) => {
      if (a.correctRate !== b.correctRate) return a.correctRate - b.correctRate;
      if (a.answered !== b.answered) return b.answered - a.answered;
      return a.topic < b.topic ? -1 : a.topic > b.topic ? 1 : 0;
    })
    .slice(0, MAX_WEAK_TOPICS);
}

/**
 * First tutor message for a weak topic: asks the tutor to find the
 * prerequisite root cause of the mistakes, search the textbook with its
 * search tool, and teach step-by-step in a Socratic way. Concise and
 * deterministic so tests can pin its contents.
 */
export function buildRootCausePrompt(
  topic: Pick<AnalyticsTopic, "topic" | "correctRate" | "subject" | "misconceptions">,
): string {
  const subjectClause = topic.subject ? ` از درس «${topic.subject}»` : "";
  const misconceptions = (topic.misconceptions ?? []).filter(Boolean);
  const misconceptionClause =
    misconceptions.length > 0
      ? ` اشتباه‌های رایج من در این مبحث: ${misconceptions.join("، ")}.`
      : "";
  return (
    `برای جبران ضعفم در مبحث «${topic.topic}»${subjectClause} کمکم کن. ` +
    `دقت من در این مبحث ${topic.correctRate}% است.${misconceptionClause} ` +
    "علت ریشه‌ای و پیش‌نیاز اشتباه‌هایم را پیدا کن؛ برای این کار از ابزار " +
    "جست‌وجو در کتاب درسی استفاده کن و بعد قدم‌به‌قدم و سقراطی، با " +
    "پرسش‌های راهنما درسش بده تا خودم به پاسخ برسم."
  );
}

/** The tutor «ask» CTA is student-only: parents/teachers never see it. */
export function shouldShowTutorCta(role: string | null | undefined): boolean {
  return role === "student";
}
