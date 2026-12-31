import type { InlineKeyboard } from "grammy";
import { InvalidArgumentAmountError } from "@/errors";
import { ChannelsService } from "@/services/backend";
import type { User } from "@/services/backend";
import type { CompareData, PieData } from "@/services/vizapi";
import { paginatedButtons } from "@/command/response/shortcuts";
import { getDifficultyCount } from "@/utils/leetcode";
import { stripEmojis } from "@/utils/format";
import type { CommandArg, CommandOptions, ParsedArgs } from "./types";

export type SolvedPeriodField =
  | "solved_last_day"
  | "solved_last_7_days"
  | "solved_last_14_days"
  | "solved_last_30_days"
  | "solved_last_90_days"
  | "solved_last_365_days";

export interface ActivityPeriod {
  key: string;
  label: string;
  field: SolvedPeriodField;
}

export const ACTIVITY_PERIODS: readonly ActivityPeriod[] = [
  { key: "1d", label: "1 Day", field: "solved_last_day" },
  { key: "7d", label: "7 Days", field: "solved_last_7_days" },
  { key: "14d", label: "14 Days", field: "solved_last_14_days" },
  { key: "30d", label: "30 Days", field: "solved_last_30_days" },
  { key: "90d", label: "90 Days", field: "solved_last_90_days" },
  { key: "365d", label: "1 Year", field: "solved_last_365_days" },
];

const PERIOD_ALIASES: Record<string, string> = {
  "1y": "365d",
};

export function findActivityPeriod(input: string): ActivityPeriod | undefined {
  const normalized = PERIOD_ALIASES[input] ?? input;
  return ACTIVITY_PERIODS.find((p) => p.key === normalized);
}

export function buildExample(options: CommandOptions): string {
  const args = options.args ?? [];
  const placeholders = args.map((arg) => arg.name).join(" ");

  let command = `/${options.name}`;

  if (placeholders) {
    command += ` ${placeholders}`;
  }

  return `\n\nExample:\n<b>${command}</b> - ${stripEmojis(options.description)}`;
}

export function parseArgs(
  text: string,
  defs: CommandArg[],
  example?: string,
): ParsedArgs {
  const parts = text
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .slice(1)
    .map((part) => part.toLowerCase());

  const requiredCount = defs.filter((a) => !a.optional).length;

  if (parts.length < requiredCount) {
    throw new InvalidArgumentAmountError(requiredCount, parts.length, example);
  }

  if (parts.length > defs.length) {
    throw new InvalidArgumentAmountError(defs.length, parts.length, example);
  }

  const result: ParsedArgs = {};

  for (let i = 0; i < defs.length; i++) {
    result[defs[i].name] = parts[i] ?? "";
  }

  return result;
}

export function buildCompareData(user1: User, user2: User): CompareData {
  const side = (u: User) => {
    const stats = u.data?.submitStats?.acSubmissionNum ?? [];
    return {
      image: u.data?.profile?.userAvatar ?? "",
      bio_fields: [
        { name: "Name", value: u.data?.profile?.realName ?? u.username },
        { name: "Username", value: u.username },
      ],
      compare_fields: [
        { name: "Problems Solved", value: u.solved },
        { name: "Cumulative Score", value: u.solved_cml },
        { name: "Easy", value: getDifficultyCount(stats, "Easy") },
        { name: "Medium", value: getDifficultyCount(stats, "Medium") },
        { name: "Hard", value: getDifficultyCount(stats, "Hard") },
        { name: "Last 30 Days", value: u.solved_last_30_days ?? 0 },
        { name: "Last 90 Days", value: u.solved_last_90_days ?? 0 },
        { name: "Active Days (90D)", value: u.active_days_last_90 ?? 0 },
      ],
    };
  };

  return { left: side(user1), right: side(user2) };
}

export function buildProblemsPieData(user: User): PieData {
  const stats = user.data?.submitStats?.acSubmissionNum ?? [];

  return {
    title: `Problems solved by ${user.username}`,
    sliceName: "Difficulty",
    sliceValue: "Count",
    sliceData: [
      {
        sliceName: "Easy",
        sliceValue: getDifficultyCount(stats, "Easy"),
        sliceColor: "#22c55e",
      },
      {
        sliceName: "Medium",
        sliceValue: getDifficultyCount(stats, "Medium"),
        sliceColor: "#eab308",
      },
      {
        sliceName: "Hard",
        sliceValue: getDifficultyCount(stats, "Hard"),
        sliceColor: "#ef4444",
      },
    ],
    chartArea: {},
    width: 600,
    height: 400,
  };
}

export function userPicker(
  name: string,
  text: string,
  options?: {
    toArgs?: (username: string) => string;
    buttons?: InlineKeyboard;
  },
) {
  const toArgs = options?.toArgs ?? ((username: string) => username);

  return paginatedButtons({
    name,
    text,
    fetchPage: (page, ctx) =>
      ChannelsService.getUsersSimplified(ctx.chatId, page),
    itemToButton: (item) => ({
      text: item.user.username,
      callback_data: `command:${name} ${toArgs(item.user.username)}`,
    }),
    buttonsPerRow: 2,
    buttons: options?.buttons,
  });
}
