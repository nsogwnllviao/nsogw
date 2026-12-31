import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { shouldShowTutorCta } from "@/lib/exams/learning-path";

// The node test environment has no DOM (see vitest.config.ts) and the
// workspace only shows the student panel after async analytics loads, so
// SSR cannot reach it. These pins assert the source-level wiring instead:
// the «مسیر جبران» panel lives in the shared student/parent branch (never
// the staff branch), both CTAs and the empty-state /exams action sit behind
// the student-only gate, and CTA1 creates a conversation then navigates to
// it. The gating rule itself is covered behaviorally in
// lib/exams/learning-path.test.ts.
function readSource(): string {
  return readFileSync(
    fileURLToPath(new URL("./ExamAnalyticsWorkspace.tsx", import.meta.url)),
    "utf8",
  );
}

describe("ExamAnalyticsWorkspace learning path (source pins)", () => {
  it("renders the panel heading in the student branch, after the topics section", () => {
    const source = readSource();

    const heading = '<h2 className="text-sm font-extrabold">مسیر جبران</h2>';
    expect(source).toContain(heading);
    expect(source.indexOf(heading)).toBeGreaterThan(
      source.indexOf("دقت مباحث"),
    );
    // Staff branch stays untouched: the panel heading appears exactly
    // once, after the non-staff branch opens.
    expect(source.split(heading)).toHaveLength(2);
    expect(source.indexOf(heading)).toBeGreaterThan(
      source.indexOf(") : student ? ("),
    );
  });

  it("shows the empty-state text to everyone and gates the /exams CTA for students", () => {
    const source = readSource();
    const emptyText = "داده کافی برای مسیر جبران نیست";
    const emptyStart = source.indexOf(emptyText);
    expect(emptyStart).toBeGreaterThan(-1);

    // Narrow to the empty-state block, ending where the weak-topic list starts.
    const emptyEnd = source.indexOf("<ul", emptyStart);
    expect(emptyEnd).toBeGreaterThan(emptyStart);
    const emptyBlock = source.slice(emptyStart, emptyEnd);

    // The empty-state message itself is ungated (shown to students and parents).
    expect(emptyBlock).toContain(emptyText);

    // The student CTA is the only action and sits inside `showStudentCtas ? (...)`.
    const gate = emptyBlock.match(/\{showStudentCtas \? \(([\s\S]*?)\) : null\}/);
    if (!gate) {
      throw new Error("empty-state CTA must be gated behind showStudentCtas");
    }
    const gatedCta = gate[1];
    expect(gatedCta).toContain("<Link");
    expect(gatedCta).toContain('href="/exams"');
    expect(gatedCta).toContain("ساخت آزمون");
    expect(gatedCta).toContain(
      'className="btn-primary mt-3 inline-flex min-h-11 items-center px-4"',
    );

    // Nothing outside the gate renders a CTA/link/button.
    const ungated = emptyBlock.replace(gate[0], "");
    expect(ungated).not.toContain("<Link");
    expect(ungated).not.toContain("<a ");
    expect(ungated).not.toContain("<button");
    expect(ungated).not.toContain("ساخت آزمون");
  });

  it("parent empty state (showStudentCtas=false) renders only the message, no CTA", () => {
    const source = readSource();
    expect(source).toContain(
      "const showStudentCtas = shouldShowTutorCta(user?.role);",
    );
    // Behavior pin: the shared panel evaluates showStudentCtas=false for parents.
    expect(shouldShowTutorCta("parent")).toBe(false);

    const emptyStart = source.indexOf("داده کافی برای مسیر جبران نیست");
    const emptyEnd = source.indexOf("<ul", emptyStart);
    const emptyBlock = source.slice(emptyStart, emptyEnd);
    // Remove the student-only gated block: what remains is the parent view.
    const parentView = emptyBlock.replace(
      /\{showStudentCtas \? \([\s\S]*?\) : null\}/,
      "",
    );
    expect(parentView).toContain("داده کافی برای مسیر جبران نیست");
    expect(parentView).not.toContain("href=");
    expect(parentView).not.toContain("<Link");
    expect(parentView).not.toContain("<a ");
    expect(parentView).not.toContain("<button");
    expect(parentView).not.toContain("ساخت آزمون");
  });

  it("gates both CTAs behind the student-only helper (parent sees cards only)", () => {
    const source = readSource();

    expect(source).toContain("shouldShowTutorCta(user?.role)");
    const cta1Index = source.indexOf("علت اشتباه و درسش را از معلم بپرس");
    const cta2Index = source.indexOf("تمرین این مبحث");
    expect(cta1Index).toBeGreaterThan(-1);
    expect(cta2Index).toBeGreaterThan(cta1Index);
    // The gate immediately preceding CTA1 wraps both CTA1 and CTA2…
    const gateIndex = source.lastIndexOf("showStudentCtas ? (", cta1Index);
    expect(gateIndex).toBeGreaterThan(-1);
    expect(source.indexOf(") : null}", cta1Index)).toBeGreaterThan(cta2Index);
    // …and the rule behind the gate accepts students only.
    expect(shouldShowTutorCta("student")).toBe(true);
    expect(shouldShowTutorCta("parent")).toBe(false);
    expect(shouldShowTutorCta("teacher")).toBe(false);
  });

  it("wires CTA1 to createConversation + buildRootCausePrompt, then navigates to the chat", () => {
    const source = readSource();

    expect(source).toContain("createConversation({");
    expect(source).toContain("firstMessage: buildRootCausePrompt(topic)");
    expect(source).toContain("router.push(`/chat/${created.id}`)");
    expect(source).toContain("onClick={() => void askTutorAboutTopic(topic)}");
    // Loading state disables the CTA while the conversation is created.
    expect(source).toContain("disabled={tutorTopic !== null}");
  });

  it("keeps CTA targets at least 44px tall", () => {
    const source = readSource();

    expect(source).toContain(
      'className="btn-primary inline-flex min-h-11 items-center px-4"',
    );
    expect(source).toContain(
      'className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-bold"',
    );
  });
});
