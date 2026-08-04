import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { ProfileWorkspace } from "@/components/profile/ProfileWorkspace";

export const metadata: Metadata = {
  title: "پروفایل | Novis",
  description: "تکمیل و ویرایش پروفایل کاربری",
};

export default function ProfilePage() {
  return (
    <AuthGuard requireAuth>
      <div className="mesh-light flex min-h-full flex-1 flex-col">
        <AppHeader />
        <ProfileWorkspace />
      </div>
    </AuthGuard>
  );
}
