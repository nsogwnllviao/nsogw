import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/app/AppShell";
import { ExamsWorkspace } from "@/components/exams/ExamsWorkspace";

export const metadata: Metadata = {
  title: "آزمون‌ساز | Nowvis",
  description: "ساخت و مدیریت آزمون از بانک سوال Nowvis",
};

export default function ExamsPage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <AppShell>
        <ExamsWorkspace />
      </AppShell>
    </AuthGuard>
  );
}
