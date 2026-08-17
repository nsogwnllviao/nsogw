import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { BillingResult } from "@/components/billing/BillingResult";

export const metadata: Metadata = {
  title: "نتیجه پرداخت | Novis",
  description: "وضعیت فعال‌سازی اشتراک Novis",
};

function ResultLoading() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div
        className="h-10 w-10 animate-spin rounded-full border-2 border-soft border-t-primary"
        role="status"
        aria-label="در حال بارگذاری"
      />
    </div>
  );
}

export default function BillingResultPage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <div className="mesh-light flex min-h-full flex-1 flex-col">
        <AppHeader />
        <Suspense fallback={<ResultLoading />}>
          <BillingResult />
        </Suspense>
      </div>
    </AuthGuard>
  );
}
