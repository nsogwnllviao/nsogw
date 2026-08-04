import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { ProfileForm } from "@/components/auth/ProfileForm";

export const metadata: Metadata = {
  title: "پروفایل | Novis",
  description: "تکمیل و ویرایش پروفایل کاربری",
};

export default function ProfilePage() {
  return (
    <AuthGuard requireAuth>
      <div className="mesh-light flex min-h-full flex-1 flex-col">
        <AppHeader />
        <main className="mx-auto w-full max-w-lg flex-1 px-4 py-8 sm:py-10">
          <div className="rounded-[1.75rem] border border-border/80 bg-surface/90 p-6 shadow-[var(--shadow-lift)] backdrop-blur-sm sm:p-8">
            <h1 className="text-2xl font-extrabold tracking-tight">پروفایل</h1>
            <p className="mt-2 text-sm leading-7 text-muted-fg sm:text-base">
              پایه، دروس تمرکز، یا اتصال به حساب فرزند را تنظیم کنید.
            </p>
            <div className="mt-7">
              <ProfileForm />
            </div>
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}
