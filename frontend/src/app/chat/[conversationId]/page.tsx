import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/app/AppHeader";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";

export const metadata: Metadata = {
  title: "گفتگو | Novis",
  description: "ادامه گفتگو با معلم هوشمند Novis",
};

type ChatConversationPageProps = {
  params: Promise<{ conversationId: string }>;
};

export default async function ChatConversationPage({ params }: ChatConversationPageProps) {
  const { conversationId } = await params;

  return (
    <AuthGuard requireAuth requireProfile>
      <div className="mesh-light flex h-dvh min-h-0 flex-col overflow-hidden">
        <AppHeader />
        <ChatWorkspace conversationId={conversationId} />
      </div>
    </AuthGuard>
  );
}
