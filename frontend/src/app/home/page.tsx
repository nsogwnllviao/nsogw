import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { HomeDashboard } from "@/components/app/HomeDashboard";

export const metadata: Metadata = {
  title: "خانه دانش‌آموز | Novis",
  description: "داشبورد پیشرفت تحصیلی و مسیر مطالعه Novis",
};

export default function HomePage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <div className="mesh-light flex min-h-full flex-1 flex-col">
        <AppHeader />
        <HomeDashboard />
      </div>
    </AuthGuard>
  );
}
