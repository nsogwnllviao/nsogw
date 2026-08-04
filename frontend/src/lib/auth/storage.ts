import type { Session, User } from "./types";

const USERS_KEY = "novis.mock.users";
const SESSION_KEY = "novis.mock.session";
const COOKIE_NAME = "novis_session";

type StoredUser = User & { password: string };

function canUseDom() {
  return typeof window !== "undefined";
}

export function readUsers(): StoredUser[] {
  if (!canUseDom()) return [];
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as StoredUser[];
  } catch {
    return [];
  }
}

export function writeUsers(users: StoredUser[]) {
  if (!canUseDom()) return;
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function readSession(): Session | null {
  if (!canUseDom()) return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    if (session.expiresAt < Date.now()) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function writeSession(session: Session) {
  if (!canUseDom()) return;
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  const maxAge = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
  document.cookie = `${COOKIE_NAME}=1; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export function clearSession() {
  if (!canUseDom()) return;
  localStorage.removeItem(SESSION_KEY);
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function updateStoredUser(user: User) {
  const users = readUsers();
  const index = users.findIndex((item) => item.id === user.id);
  if (index === -1) return;
  users[index] = { ...users[index], ...user };
  writeUsers(users);
}

export { COOKIE_NAME };
export type { StoredUser };
