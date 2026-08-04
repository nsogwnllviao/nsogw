import { readSession } from "@/lib/auth/storage";
import { SUBJECTS, type SubjectId, type User } from "@/lib/auth/types";
import { listConversations } from "@/lib/chat/mock-chat";
import {
  DashboardError,
  type ActivityItem,
  type StudentDashboardData,
  type StudyFocus,
  type SubjectScore,
  type TopicMastery,
  type WeeklyPoint,
} from "./types";

function delay(ms = 380) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireStudent(): User {
  const session = readSession();
  if (!session) {
    throw new DashboardError("UNAUTHORIZED", "لطفاً دوباره وارد شوید.");
  }
  if (session.user.role !== "student") {
    throw new DashboardError("FORBIDDEN", "داشبورد پیشرفت فقط برای دانش‌آموز در دسترس است.");
  }
  return session.user;
}

function subjectLabel(subject: SubjectId) {
  return SUBJECTS.find((item) => item.id === subject)?.label ?? "درس";
}

/** Deterministic pseudo-random from string — stable mock per user. */
function hashSeed(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed: number, min: number, max: number, salt = 0) {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  const t = x - Math.floor(x);
  return Math.round(min + t * (max - min));
}

const TOPIC_BANK: Record<SubjectId, { topic: string; suggestion: string; prompt: string }[]> = {
  math: [
    {
      topic: "معادله درجه دو",
      suggestion: "۳ تمرین از فصل معادلات را با معلم هوشمند حل کن و روی تشخیص دلتا تمرکز کن.",
      prompt: "می‌خوام معادله درجه دو را قدم‌به‌قدم مرور کنم؛ از تشخیص دلتا شروع کنیم.",
    },
    {
      topic: "تابع خطی",
      suggestion: "نمودار دو تابع خطی را مقایسه کن و شیب را با مثال عددی بساز.",
      prompt: "درباره شیب تابع خطی سوال دارم؛ با یک مثال ساده راهنمایی‌ام کن.",
    },
    {
      topic: "احتمال",
      suggestion: "۱۰ سوال کوتاه احتمال با فضای نمونه محدود تمرین کن.",
      prompt: "احتمال را با فضای نمونه محدود برایم مرور کن.",
    },
  ],
  science: [
    {
      topic: "سلول و اندامک‌ها",
      suggestion: "تفاوت میتوکندری و کلروپلاست را با یک جدول کوچک بنویس.",
      prompt: "تفاوت میتوکندری و کلروپلاست را قدم‌به‌قدم بگو، نه جواب آماده.",
    },
    {
      topic: "نیرو و حرکت",
      suggestion: "سه مثال روزمره از قانون دوم نیوتن پیدا کن و با معلم چک کن.",
      prompt: "قانون دوم نیوتن را با مثال روزمره برام توضیح بده.",
    },
  ],
  physics: [
    {
      topic: "حرکت یکنواخت",
      suggestion: "فرمول‌های v و x را با یک مسئله ترکیبی مرور کن.",
      prompt: "یک مسئله حرکت یکنواخت بده و قدم‌به‌قدم راهنمایی کن.",
    },
    {
      topic: "کار و انرژی",
      suggestion: "رابطه کار و انرژی جنبشی را با نمودار ساده بازبینی کن.",
      prompt: "کار و انرژی جنبشی را با نمودار ساده مرور کنیم.",
    },
  ],
  chemistry: [
    {
      topic: "جدول تناوبی",
      suggestion: "گروه‌های اصلی را با ویژگی‌های مشترک مرور کن.",
      prompt: "گروه‌های اصلی جدول تناوبی را با ویژگی‌ها مرور کنیم.",
    },
    {
      topic: "واکنش‌ها",
      suggestion: "دو واکنش جابه‌جایی را موازنه کن و دلیل ضرایب را بپرس.",
      prompt: "موازنه واکنش جابه‌جایی را قدم‌به‌قدم یادم بده.",
    },
  ],
  persian: [
    {
      topic: "آرایه‌های ادبی",
      suggestion: "تشبیه و استعاره را در دو بیت مشخص تشخیص بده.",
      prompt: "تفاوت تشبیه و استعاره را با مثال بیت بگو.",
    },
    {
      topic: "دستور زبان",
      suggestion: "نقش دستوری کلمات یک جمله را مشخص کن و با معلم چک کن.",
      prompt: "نقش دستوری کلمات این جمله را قدم‌به‌قدم بررسی کنیم.",
    },
  ],
  arabic: [
    {
      topic: "صرف فعل",
      suggestion: "صرف فعل ماضی یک ریشه را کامل بنویس و اشتباهات رایج را بپرس.",
      prompt: "صرف فعل ماضی را با یک ریشه تمرین کنیم.",
    },
    {
      topic: "ترجمه جمله",
      suggestion: "پنج جمله کوتاه را ترجمه کن و ساختار جمله را مقایسه کن.",
      prompt: "ترجمه چند جمله کوتاه عربی را با هم تمرین کنیم.",
    },
  ],
  english: [
    {
      topic: "Present Perfect",
      suggestion: "۸ جمله با since/for بساز و زمان فعل را چک کن.",
      prompt: "Present Perfect را با since و for قدم‌به‌قدم تمرین کنیم.",
    },
    {
      topic: "Vocabulary — School",
      suggestion: "۱۵ واژه مرتبط با مدرسه را در جمله به‌کار ببر.",
      prompt: "واژه‌های مرتبط با مدرسه را در جمله تمرین کنیم.",
    },
  ],
};

function pickSubjects(user: User): SubjectId[] {
  if (user.profile.subjects.length > 0) return user.profile.subjects;
  return ["math", "science", "persian"];
}

function buildSubjectScores(user: User, seed: number): SubjectScore[] {
  return pickSubjects(user).map((subject, index) => {
    const score = seeded(seed, 48, 92, index * 3 + 1);
    const peerAverage = seeded(seed, 55, 78, index * 3 + 2);
    return { subject, score, peerAverage };
  });
}

function buildWeeklyTrend(seed: number): WeeklyPoint[] {
  const labels = ["هفته ۱", "هفته ۲", "هفته ۳", "هفته ۴", "هفته ۵", "هفته ۶"];
  return labels.map((weekLabel, index) => ({
    weekLabel,
    score: seeded(seed, 52 + index * 2, 70 + index * 4, 20 + index),
    peerAverage: seeded(seed, 58, 72, 40 + index),
  }));
}

function buildTopics(
  subjects: SubjectId[],
  seed: number,
  kind: "weak" | "strong",
): TopicMastery[] {
  const items: TopicMastery[] = [];
  subjects.forEach((subject, sIndex) => {
    const bank = TOPIC_BANK[subject] ?? [];
    bank.forEach((entry, tIndex) => {
      const mastery =
        kind === "weak"
          ? seeded(seed, 28, 58, sIndex * 10 + tIndex + 100)
          : seeded(seed, 72, 96, sIndex * 10 + tIndex + 200);
      const trendRoll = seeded(seed, 0, 2, sIndex * 7 + tIndex + 300);
      const trend: TopicMastery["trend"] =
        trendRoll === 0 ? "up" : trendRoll === 1 ? "down" : "flat";
      items.push({
        id: `${kind}_${subject}_${tIndex}`,
        subject,
        topic: entry.topic,
        mastery,
        trend,
        suggestion: entry.suggestion,
        chatPrompt: entry.prompt,
      });
    });
  });

  items.sort((a, b) => (kind === "weak" ? a.mastery - b.mastery : b.mastery - a.mastery));
  return items.slice(0, kind === "weak" ? 4 : 3);
}

function buildStudyPlan(weak: TopicMastery[], seed: number): StudyFocus[] {
  return weak.slice(0, 3).map((topic, index) => ({
    id: `focus_${topic.id}`,
    subject: topic.subject,
    title: `تمرین ${topic.topic}`,
    durationMinutes: seeded(seed, 20, 45, index + 50),
    reason: topic.suggestion,
  }));
}

function formatRelative(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return "همین الان";
  if (hours < 24) return `${hours} ساعت پیش`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "دیروز";
  return `${days} روز پیش`;
}

async function buildRecentActivity(userId: string): Promise<ActivityItem[]> {
  try {
    const conversations = await listConversations();
    const fromChat: ActivityItem[] = conversations.slice(0, 4).map((c) => ({
      id: `act_${c.id}`,
      type: "chat" as const,
      title: c.title,
      subject: c.subject,
      at: formatRelative(c.updatedAt),
      href: `/chat/${c.id}`,
    }));

    if (fromChat.length >= 2) return fromChat;

    const extras: ActivityItem[] = [
      {
        id: "act_quiz_demo",
        type: "quiz",
        title: "مرور کوتاه ریاضی — ۱۰ سوال",
        subject: "math",
        at: "۲ روز پیش",
      },
      {
        id: "act_review_demo",
        type: "review",
        title: `مرور پیشنهادشده برای ${userId === "demo-student" ? "آوا" : "تو"}`,
        subject: "science",
        at: "۳ روز پیش",
      },
    ];

    return [...fromChat, ...extras].slice(0, 4);
  } catch {
    return [
      {
        id: "act_fallback",
        type: "chat",
        title: "شروع گفتگو با معلم هوشمند",
        at: "—",
        href: "/chat",
      },
    ];
  }
}

export async function getStudentDashboard(): Promise<StudentDashboardData> {
  await delay();
  const user = requireStudent();
  const seed = hashSeed(`${user.id}:${user.profile.grade ?? 0}`);
  const subjects = pickSubjects(user);
  const subjectScores = buildSubjectScores(user, seed);
  const weeklyTrend = buildWeeklyTrend(seed);
  const weakTopics = buildTopics(subjects, seed, "weak");
  const strongTopics = buildTopics(subjects, seed, "strong");
  const studyPlan = buildStudyPlan(weakTopics, seed);
  const recentActivity = await buildRecentActivity(user.id);

  const overallScore = Math.round(
    subjectScores.reduce((sum, s) => sum + s.score, 0) / Math.max(subjectScores.length, 1),
  );
  const peerOverallAverage = Math.round(
    subjectScores.reduce((sum, s) => sum + s.peerAverage, 0) / Math.max(subjectScores.length, 1),
  );
  const first = weeklyTrend[0]?.score ?? overallScore;
  const last = weeklyTrend[weeklyTrend.length - 1]?.score ?? overallScore;

  return {
    studentId: user.id,
    grade: user.profile.grade,
    streakDays: seeded(seed, 2, 14, 9),
    questionsThisWeek: seeded(seed, 8, 28, 11),
    overallScore,
    peerOverallAverage,
    weeklyDelta: last - first,
    subjectScores,
    weeklyTrend,
    weakTopics,
    strongTopics,
    studyPlan,
    recentActivity,
    generatedAt: new Date().toISOString(),
  };
}

export function getSubjectLabel(subject: SubjectId) {
  return subjectLabel(subject);
}
