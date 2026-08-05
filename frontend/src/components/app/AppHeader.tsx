"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, MessageCircle, Sparkles, UserRound } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useAuth } from "@/contexts/auth-context";

export function AppHeader() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const chatActive = pathname.startsWith("/chat");

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-border/70 bg-surface/80 px-4 py-3 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Link href="/home" className="inline-flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-deep text-on-primary">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <span className="font-display text-lg font-bold">Novis</span>
        </Link>

        <div className="flex items-center gap-2">
          {user?.role === "student" ? (
            <Link
              href="/chat"
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
                chatActive
                  ? "border-primary/40 bg-soft/70 text-primary-deep"
                  : "border-border bg-surface text-foreground hover:border-primary/40"
              }`}
            >
              <MessageCircle className="h-4 w-4 text-primary-deep" aria-hidden />
              <span className="hidden sm:inline">معلم هوشمند</span>
            </Link>
          ) : null}
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-foreground transition hover:border-primary/40"
          >
            <UserRound className="h-4 w-4 text-primary-deep" aria-hidden />
            <span className="hidden sm:inline">{user?.profile.fullName ?? "پروفایل"}</span>
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-muted-fg transition hover:border-primary/40 hover:text-foreground"
            aria-label="خروج"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
