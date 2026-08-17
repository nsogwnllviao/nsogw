import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { BillingWorkspace } from "@/components/billing/BillingWorkspace";

export const metadata: Metadata = {
  title: "اشتراک | Novis",
  description: "ارتقا سهمیه معلم هوشمند Novis با پلن دانش‌آموز",
};

function BillingLoading() {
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

export default function BillingPage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <div className="mesh-light flex min-h-full flex-1 flex-col">
        <AppHeader />
        <Suspense fallback={<BillingLoading />}>
          <BillingWorkspace />
        </Suspense>
      </div>
    </AuthGuard>
  );
}
