import type { Metadata } from "next";
import { Suspense } from "react";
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

function ChatLoading() {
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

export default async function ChatConversationPage({ params }: ChatConversationPageProps) {
  const { conversationId } = await params;

  return (
    <AuthGuard requireAuth requireProfile>
      <div className="mesh-light flex h-dvh min-h-0 flex-col overflow-hidden">
        <AppHeader />
        <Suspense fallback={<ChatLoading />}>
          <ChatWorkspace conversationId={conversationId} />
        </Suspense>
      </div>
    </AuthGuard>
  );
}
