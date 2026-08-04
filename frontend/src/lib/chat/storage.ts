import type { Conversation, DailyUsage } from "./types";

const CONVERSATIONS_KEY = "novis.mock.conversations";
const USAGE_KEY = "novis.mock.chat.usage";

function canUseDom() {
  return typeof window !== "undefined";
}

export function readConversations(): Conversation[] {
  if (!canUseDom()) return [];
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Conversation[];
  } catch {
    return [];
  }
}

export function writeConversations(conversations: Conversation[]) {
  if (!canUseDom()) return;
  localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
}

export type UsageStore = Record<string, DailyUsage>;

export function readUsageStore(): UsageStore {
  if (!canUseDom()) return {};
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as UsageStore;
  } catch {
    return {};
  }
}

export function writeUsageStore(store: UsageStore) {
  if (!canUseDom()) return;
  localStorage.setItem(USAGE_KEY, JSON.stringify(store));
}
