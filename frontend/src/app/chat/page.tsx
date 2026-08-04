import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";

export const metadata: Metadata = {
  title: "معلم هوشمند | Novis",
  description: "گفتگو با معلم هوشمند Novis و مرور تاریخچه مکالمات",
};

export default function ChatPage() {
  return (
    <AuthGuard requireAuth requireProfile>
      <div className="mesh-light flex h-dvh min-h-0 flex-col overflow-hidden">
        <AppHeader />
        <ChatWorkspace />
      </div>
    </AuthGuard>
  );
}
