import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LbContext } from "@/utils/context";
import { MAX_PAGINATION_HANDLERS, PaginationRegistry } from "./registry";
import { makeFakeBot } from "../../../../tests/helpers/makeFakeBot";
import { makeFakeContext } from "../../../../tests/helpers/makeFakeContext";
import { mustGet } from "../../../../tests/helpers/mustGet";

const mocks = vi.hoisted(() => ({
  paginationErrorsTotal: { inc: vi.fn() },
}));

vi.mock("@/metrics", () => ({
  paginationErrorsTotal: mocks.paginationErrorsTotal,
}));

const PAGE_PATTERN = /^(\w+)_page:(\d+)$/;

function registerHandler(name: string, chatId = 123) {
  const fetchPage = vi.fn(async () => ({ count: 1, results: [{ id: 1 }] }));
  const renderPage = vi.fn(
    async (
      _lbCtx: LbContext,
      _data: unknown,
      _page: number,
      _size: number,
      editReply: (text: string, options?: object) => Promise<unknown>,
    ) => {
      await editReply("page rendered");
    },
  );

  PaginationRegistry.registerHandler(chatId, name, {
    fetchPage,
    renderPage,
    defaultPageSize: 10,
    defaultButtonsPerRow: 2,
  } as never);

  return { fetchPage, renderPage };
}

describe("PaginationRegistry", () => {
  let capture: (ctx: unknown) => Promise<unknown>;

  beforeEach(() => {
    mocks.paginationErrorsTotal.inc.mockClear();
    PaginationRegistry.maxHandlers = MAX_PAGINATION_HANDLERS;
    const fake = makeFakeBot();
    PaginationRegistry.setBot(fake.bot);
    capture = (ctx) =>
      Promise.resolve(
        mustGet(fake.registeredCallbacks, PAGE_PATTERN.source)(ctx as never),
      );
  });

  afterEach(() => {
    PaginationRegistry.maxHandlers = MAX_PAGINATION_HANDLERS;
  });

  it("registers a pagination callback query handler", () => {
    const fake = makeFakeBot();
    PaginationRegistry.setBot(fake.bot);
    expect(fake.registeredCallbacks.has(PAGE_PATTERN.source)).toBe(true);
  });

  it("notifies the user when tapping an expired or unknown pagination list", async () => {
    const { fetchPage } = registerHandler("leaderboard");
    const ctx = makeFakeContext({
      match: ["unknown_page:1", "unknown", "1"],
    });
    await capture(ctx);
    expect(fetchPage).not.toHaveBeenCalled();
    expect(ctx.answerCallbackQuery).toHaveBeenCalledWith({
      text: "⚠️ This list has expired. Please run the command again.",
      show_alert: true,
    });
  });

  it("fails safely when the match is missing", async () => {
    const { fetchPage } = registerHandler("leaderboard");
    const ctx = makeFakeContext({ match: null });
    await capture(ctx);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("answers an invalid page number without fetching", async () => {
    const { fetchPage } = registerHandler("leaderboard");
    const ctx = makeFakeContext({
      match: ["leaderboard_page:0", "leaderboard", "0"],
    });
    await capture(ctx);

    expect(fetchPage).not.toHaveBeenCalled();
    expect(ctx.answerCallbackQuery).toHaveBeenCalledWith(
      "Invalid page number.",
    );
  });

  it("fetches and renders the requested page", async () => {
    const { fetchPage, renderPage } = registerHandler("leaderboard");
    const ctx = makeFakeContext({
      match: ["leaderboard_page:1", "leaderboard", "1"],
    });
    await capture(ctx);

    expect(fetchPage).toHaveBeenCalledWith(1, expect.any(LbContext));
    expect(renderPage).toHaveBeenCalledTimes(1);
    expect(ctx.editMessageText).toHaveBeenCalledWith(
      "page rendered",
      undefined,
    );
    expect(ctx.answerCallbackQuery).toHaveBeenCalledWith();
  });

  it("ignores taps with an empty page name", async () => {
    const { fetchPage } = registerHandler("leaderboard");
    const ctx = makeFakeContext({ match: ["_page:1", "", "1"] });
    await capture(ctx);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("reports no data to the user", async () => {
    PaginationRegistry.registerHandler(123, "empty", {
      fetchPage: vi.fn(async () => ({ count: 0, results: [] })),
      renderPage: vi.fn(),
      defaultPageSize: 10,
    } as never);

    const ctx = makeFakeContext({ match: ["empty_page:1", "empty", "1"] });
    await capture(ctx);

    expect(ctx.answerCallbackQuery).toHaveBeenCalledWith("❗ No data found.");
    expect(mocks.paginationErrorsTotal.inc).toHaveBeenCalledWith({
      name: "empty",
    });
  });

  it("logs and answers with an error message for unexpected failures", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("boom");
    PaginationRegistry.registerHandler(123, "broken", {
      fetchPage: vi.fn(async () => ({ count: 1, results: [{ id: 1 }] })),
      renderPage: vi.fn(async () => {
        throw boom;
      }),
      defaultPageSize: 10,
    } as never);

    const ctx = makeFakeContext({ match: ["broken_page:1", "broken", "1"] });
    await capture(ctx);

    expect(errorSpy).toHaveBeenCalledWith('Pagination "broken" failed:', boom);
    expect(ctx.answerCallbackQuery).toHaveBeenCalledWith(
      "❗ Failed to fetch data.",
    );
    expect(ctx.editMessageText).not.toHaveBeenCalled();
    expect(mocks.paginationErrorsTotal.inc).toHaveBeenCalledWith({
      name: "broken",
    });
    errorSpy.mockRestore();
  });

  it("keeps pagination flows isolated between chats", async () => {
    const chatA = registerHandler("compare", 111);
    const chatB = registerHandler("compare", 222);

    await capture(
      makeFakeContext({
        chatId: 111,
        match: ["compare_page:2", "compare", "2"],
      }),
    );
    await capture(
      makeFakeContext({
        chatId: 222,
        match: ["compare_page:2", "compare", "2"],
      }),
    );

    expect(chatA.fetchPage).toHaveBeenCalledTimes(1);
    expect(chatB.fetchPage).toHaveBeenCalledTimes(1);
    expect(chatB.renderPage).toHaveBeenCalledTimes(1);
  });

  it("does not run another chat's handler", async () => {
    const { fetchPage } = registerHandler("compare", 111);

    await capture(
      makeFakeContext({
        chatId: 999,
        match: ["compare_page:1", "compare", "1"],
      }),
    );

    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("ignores taps without a chat", async () => {
    const { fetchPage } = registerHandler("leaderboard");
    const ctx = makeFakeContext({
      match: ["leaderboard_page:1", "leaderboard", "1"],
    }) as unknown as { chat?: unknown };

    delete ctx.chat;
    await capture(ctx);

    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("evicts the least-recently-used pagination handler when maxHandlers is exceeded", async () => {
    PaginationRegistry.maxHandlers = 2;

    const first = registerHandler("first", 501);
    const second = registerHandler("second", 502);

    // Access first so second becomes the oldest
    await capture(
      makeFakeContext({ chatId: 501, match: ["first_page:1", "first", "1"] }),
    );
    expect(first.fetchPage).toHaveBeenCalledTimes(1);

    // Adding third should evict second (not first)
    registerHandler("third", 503);

    const evictedCtx = makeFakeContext({
      chatId: 502,
      match: ["second_page:1", "second", "1"],
    });
    await capture(evictedCtx);
    expect(second.fetchPage).not.toHaveBeenCalled();
    expect(evictedCtx.answerCallbackQuery).toHaveBeenCalledWith({
      text: "⚠️ This list has expired. Please run the command again.",
      show_alert: true,
    });

    // First should still be active
    await capture(
      makeFakeContext({ chatId: 501, match: ["first_page:2", "first", "2"] }),
    );
    expect(first.fetchPage).toHaveBeenCalledTimes(2);
  });
});
