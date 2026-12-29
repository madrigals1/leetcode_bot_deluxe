import type { Bot, Context } from "grammy";

import { LbContext } from "@/utils/context";
import { LeetCodeBotError, DataNotFoundError } from "@/errors";
import { paginationErrorsTotal } from "@/metrics";
import { stripHtml } from "@/utils/format";
import type { PaginationHandlerData } from "@/command/types";

export const MAX_PAGINATION_HANDLERS = 1_000;

export class PaginationRegistry {
  private static handlers = new Map<string, PaginationHandlerData>();
  static maxHandlers = MAX_PAGINATION_HANDLERS;

  static setBot(bot: Bot) {
    bot.callbackQuery(/^(\w+)_page:(\d+)$/, async (ctx: Context) => {
      const match = ctx.match as RegExpMatchArray | undefined;
      if (!match) {
        return;
      }

      const name = match[1];
      if (!name) {
        return;
      }

      const chatId = ctx.chat?.id;
      if (chatId === undefined) {
        return;
      }

      const key = PaginationRegistry.key(chatId, name);
      const data = PaginationRegistry.handlers.get(key);
      if (!data) {
        await ctx.answerCallbackQuery({
          text: "⚠️ This list has expired. Please run the command again.",
          show_alert: true,
        });
        return;
      }

      // Refresh LRU recency on active pagination
      PaginationRegistry.handlers.delete(key);
      PaginationRegistry.handlers.set(key, data);

      try {
        const lbCtx = new LbContext(ctx);
        const page = Number(match[2]);
        if (!Number.isInteger(page) || page < 1) {
          await ctx.answerCallbackQuery("Invalid page number.");
          return;
        }
        const fetchResult = await data.fetchPage(page, lbCtx);

        const fetchResults = (fetchResult as { results?: unknown[] }).results;
        if (
          !fetchResult ||
          (Array.isArray(fetchResults) && fetchResults.length === 0)
        ) {
          throw new DataNotFoundError();
        }

        const editReply = (text: string, options?: object) =>
          lbCtx.editMessageText(text, options);

        await data.renderPage(
          lbCtx,
          fetchResult,
          page,
          data.defaultPageSize,
          editReply,
          data.defaultButtonsPerRow,
        );
        await ctx.answerCallbackQuery();
      } catch (error) {
        paginationErrorsTotal.inc({ name });

        if (error instanceof LeetCodeBotError) {
          await ctx.answerCallbackQuery(stripHtml(error.message));
          return;
        }
        console.error(`Pagination "${name}" failed:`, error);
        await ctx.answerCallbackQuery("❗ Failed to fetch data.");
      }
    });
  }

  static registerHandler(
    chatId: number,
    name: string,
    data: PaginationHandlerData,
  ) {
    const key = PaginationRegistry.key(chatId, name);
    PaginationRegistry.handlers.delete(key);
    PaginationRegistry.handlers.set(key, data);

    while (PaginationRegistry.handlers.size > PaginationRegistry.maxHandlers) {
      for (const oldest of PaginationRegistry.handlers.keys()) {
        PaginationRegistry.handlers.delete(oldest);
        break;
      }
    }
  }

  private static key(chatId: number, name: string) {
    return `${chatId}:${name}`;
  }
}
