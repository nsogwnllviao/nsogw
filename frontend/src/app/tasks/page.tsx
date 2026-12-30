import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/app/AppShell";
import { TasksWorkspace } from "@/components/tasks/TasksWorkspace";

export const metadata: Metadata = {
  title: "تسک‌ها | Nowvis",
  description: "تعریف، مدیریت و پیگیری تسک‌های آموزشی در میز کار Nowvis",
};

export default function TasksPage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <AppShell>
        <TasksWorkspace />
      </AppShell>
    </AuthGuard>
  );
}
