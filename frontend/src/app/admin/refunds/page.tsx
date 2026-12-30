import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/app/AppShell";
import { AdminRefundsWorkspace } from "@/components/billing/AdminRefundsWorkspace";

export const metadata: Metadata = {
  title: "استرداد‌ها | Nowvis",
  description: "بررسی درخواست‌های استرداد پرداخت در Nowvis",
};

export default function AdminRefundsPage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <AppShell>
        <AdminRefundsWorkspace />
      </AppShell>
    </AuthGuard>
  );
}
