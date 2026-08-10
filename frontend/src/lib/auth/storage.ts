import type { Session } from "@/lib/auth/types";

const SESSION_KEY = "novis.auth.session";
const COOKIE_NAME = "novis_session";

function canUseDom() {
  return typeof window !== "undefined";
}

export function readSession(): Session | null {
  if (!canUseDom()) return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    if (!session.token || !session.refreshToken) {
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
  const maxAge = Math.max(
    0,
    Math.floor((session.expiresAt - Date.now()) / 1000),
  );
  // Soft cookie for UX only — tokens live in localStorage for the SPA client.
  document.cookie = `${COOKIE_NAME}=1; path=/; max-age=${Math.max(maxAge, 60 * 60 * 24 * 7)}; SameSite=Lax`;
}

export function clearSession() {
  if (!canUseDom()) return;
  localStorage.removeItem(SESSION_KEY);
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export { COOKIE_NAME };
