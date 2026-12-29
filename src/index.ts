import { Bot } from "grammy";
import { TELEGRAM_BOT_TOKEN } from "./constants";
import { CommandRegistry } from "./command";
import { CallbackRegistry } from "./callback";
import { PaginationRegistry } from "@/command/response/pagination/registry";
import { VizApiService } from "@/services/vizapi";
import { HealthCheckService } from "@/services/backend/health_check_service";
import { startMetricsServer, uncaughtErrorsTotal } from "@/metrics";
import { formatUptime } from "@/utils/format";

// Side-effect: ensures @callback decorators execute and register handlers
import "./callback/callbacks";

const PARSE_MODE_METHODS = new Set([
  "sendMessage",
  "sendPhoto",
  "sendVideo",
  "sendAudio",
  "sendDocument",
  "sendAnimation",
  "sendVoice",
  "copyMessage",
  "editMessageText",
  "editMessageCaption",
]);

(async () => {
  const [vizHealth, backendHealth] = await Promise.all([
    VizApiService.health(),
    HealthCheckService.health(),
  ]);
  console.log(
    `VizAPI health: ${vizHealth.status} (uptime ${formatUptime(vizHealth.uptime)})`,
  );
  console.log(
    `Backend health: ${backendHealth.status} (db ${backendHealth.database}, ` +
      `${backendHealth.service} v${backendHealth.version}, uptime ${formatUptime(backendHealth.uptime)})`,
  );

  startMetricsServer();

  const bot = new Bot(TELEGRAM_BOT_TOKEN);

  // Default parse_mode to HTML on methods that support it, without mutating payload
  bot.api.config.use((prev, method, payload, signal) => {
    if (
      PARSE_MODE_METHODS.has(method) &&
      typeof payload === "object" &&
      payload !== null &&
      !("parse_mode" in payload)
    ) {
      return prev(method, { ...payload, parse_mode: "HTML" }, signal);
    }
    return prev(method, payload, signal);
  });

  CommandRegistry.setBot(bot);
  CommandRegistry.registerAllCommands();
  CallbackRegistry.setBot(bot);
  CallbackRegistry.registerAllCallbacks();
  PaginationRegistry.setBot(bot);

  bot.catch((err) => {
    uncaughtErrorsTotal.inc({
      error: err.error instanceof Error ? err.error.name : "unknown",
    });
    console.error("Unhandled bot error:", err.error);
    const ctx = err.ctx;
    if (ctx?.callbackQuery) {
      ctx.answerCallbackQuery("An error occurred. Please try again.");
    }
  });

  bot.start({
    onStart: (botInfo) => console.log(`Bot @${botInfo.username} is running.`),
  });
})();
