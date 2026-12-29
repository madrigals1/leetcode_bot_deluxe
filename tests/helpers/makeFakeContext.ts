import type { Context } from "grammy";
import { vi } from "vitest";

export interface FakeContextOptions {
  chatId?: number;
  chatType?: "private" | "group" | "supergroup" | "channel";
  telegramUsername?: string;
  memberStatus?: "creator" | "administrator" | "member";
  match?: RegExpMatchArray | null;
}

export function makeFakeContext(options: FakeContextOptions = {}) {
  const {
    chatId = 123,
    chatType = "private",
    telegramUsername = "alice",
    memberStatus = "member",
    match = null,
  } = options;

  const ctx = {
    chat: { id: chatId, type: chatType },
    from: { id: 1, username: telegramUsername },
    api: {
      getChatMember: vi.fn(async () => ({ status: memberStatus })),
    },
    match,
    reply: vi.fn(),
    replyWithPhoto: vi.fn(),
    editMessageText: vi.fn(),
    editMessageMedia: vi.fn(),
    answerCallbackQuery: vi.fn(),
  };

  return ctx as unknown as Context;
}
