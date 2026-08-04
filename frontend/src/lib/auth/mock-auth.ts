import {
  clearSession,
  readSession,
  readUsers,
  updateStoredUser,
  writeSession,
  writeUsers,
  type StoredUser,
} from "./storage";
import {
  AuthError,
  type AuthCredentials,
  type RegisterInput,
  type Session,
  type UpdateProfileInput,
  type User,
} from "./types";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const DEMO_USERS: StoredUser[] = [
  {
    id: "demo-student",
    email: "student@novis.app",
    password: "novis1234",
    role: "student",
    createdAt: "2026-07-01T08:00:00.000Z",
    profile: {
      fullName: "آوا محمدی",
      phone: "09120000001",
      grade: 9,
      subjects: ["math", "science", "persian"],
      completed: true,
    },
  },
  {
    id: "demo-parent",
    email: "parent@novis.app",
    password: "novis1234",
    role: "parent",
    createdAt: "2026-07-01T08:00:00.000Z",
    profile: {
      fullName: "سارا محمدی",
      phone: "09120000002",
      subjects: [],
      childInviteCode: "NOVIS-9A2K",
      completed: true,
    },
  },
];

function delay(ms = 420) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function stripPassword(user: StoredUser): User {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    profile: user.profile,
  };
}

function createToken(prefix: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now()}${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${random}`;
}

function ensureSeedUsers() {
  const existing = readUsers();
  if (existing.length > 0) return existing;

  writeUsers(DEMO_USERS);
  return DEMO_USERS;
}

function createSession(user: StoredUser): Session {
  const safeUser = stripPassword(user);
  const session: Session = {
    token: createToken("access"),
    refreshToken: createToken("refresh"),
    expiresAt: Date.now() + TOKEN_TTL_MS,
    user: safeUser,
  };
  writeSession(session);
  return session;
}

function requireSession(): Session {
  const session = readSession();
  if (!session) {
    throw new AuthError("UNAUTHORIZED", "لطفاً دوباره وارد شوید.");
  }
  return session;
}

export const DEMO_CREDENTIALS = {
  student: { email: "student@novis.app", password: "novis1234" },
  parent: { email: "parent@novis.app", password: "novis1234" },
} as const;

/** Mock auth API — swap this module for real backend calls later. */
export async function getSession(): Promise<Session | null> {
  await delay(120);
  ensureSeedUsers();
  return readSession();
}

export async function login(input: AuthCredentials): Promise<Session> {
  await delay();
  const users = ensureSeedUsers();
  const email = normalizeEmail(input.email);
  const user = users.find((item) => item.email === email);

  if (!user || user.password !== input.password) {
    throw new AuthError("INVALID_CREDENTIALS", "ایمیل یا رمز عبور نادرست است.");
  }

  return createSession(user);
}

export async function register(input: RegisterInput): Promise<Session> {
  await delay();
  const users = ensureSeedUsers();
  const email = normalizeEmail(input.email);

  if (!email.includes("@")) {
    throw new AuthError("VALIDATION", "ایمیل معتبر وارد کنید.");
  }

  if (input.password.length < 8) {
    throw new AuthError("WEAK_PASSWORD", "رمز عبور باید حداقل ۸ کاراکتر باشد.");
  }

  if (users.some((item) => item.email === email)) {
    throw new AuthError("EMAIL_TAKEN", "این ایمیل قبلاً ثبت شده است.");
  }

  const user: StoredUser = {
    id: createToken("user"),
    email,
    password: input.password,
    role: input.role,
    createdAt: new Date().toISOString(),
    profile: {
      fullName: input.fullName.trim(),
      subjects: [],
      completed: false,
    },
  };

  writeUsers([...users, user]);
  return createSession(user);
}

export async function logout(): Promise<void> {
  await delay(180);
  clearSession();
}

export async function requestPasswordReset(email: string): Promise<{ ok: true }> {
  await delay();
  const users = ensureSeedUsers();
  const normalized = normalizeEmail(email);
  const exists = users.some((item) => item.email === normalized);

  if (!exists) {
    throw new AuthError("NOT_FOUND", "حسابی با این ایمیل پیدا نشد.");
  }

  // Mock only: no email is sent. UI shows a success state.
  return { ok: true };
}

export async function updateProfile(input: UpdateProfileInput): Promise<Session> {
  await delay();
  const session = requireSession();
  const users = ensureSeedUsers();
  const index = users.findIndex((item) => item.id === session.user.id);

  if (index === -1) {
    throw new AuthError("NOT_FOUND", "کاربر پیدا نشد.");
  }

  if (!input.fullName.trim()) {
    throw new AuthError("VALIDATION", "نام کامل الزامی است.");
  }

  if (session.user.role === "student" && !input.grade) {
    throw new AuthError("VALIDATION", "پایه تحصیلی را انتخاب کنید.");
  }

  if (session.user.role === "student" && input.subjects.length === 0) {
    throw new AuthError("VALIDATION", "حداقل یک درس را انتخاب کنید.");
  }

  if (session.user.role === "parent") {
    const code = input.childInviteCode?.trim();
    if (!code || code.length < 4) {
      throw new AuthError("VALIDATION", "کد دعوت فرزند را وارد کنید.");
    }
  }

  const nextUser: StoredUser = {
    ...users[index],
    profile: {
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() || undefined,
      grade: session.user.role === "student" ? input.grade : undefined,
      subjects: session.user.role === "student" ? input.subjects : [],
      childInviteCode:
        session.user.role === "parent" ? input.childInviteCode?.trim() : undefined,
      completed: true,
    },
  };

  users[index] = nextUser;
  writeUsers(users);
  updateStoredUser(stripPassword(nextUser));

  const nextSession: Session = {
    ...session,
    user: stripPassword(nextUser),
  };
  writeSession(nextSession);
  return nextSession;
}
