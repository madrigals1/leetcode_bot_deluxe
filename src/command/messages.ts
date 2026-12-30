import {
  CML_EASY_POINTS,
  CML_HARD_POINTS,
  CML_MEDIUM_POINTS,
} from "@/constants";
import type { AdminData, RankResponse, User } from "@/services/backend";
import { boldUsername, humanizeTimestamp } from "@/utils/format";
import { html, raw } from "@/utils/html";
import { getDifficultyCount } from "@/utils/leetcode";

const ACTIVITY_DATA_WARNING = html`
  <blockquote>⚠️ Tracking started on Oct 3, 2026.
  Stats before this date aren't included.</blockquote>
`;

export function formatSuperadmin(
  chatId: number,
  channelUserCount: number,
  adminData: AdminData,
  superAdminUsernames: string[],
): string {
  const superAdmins = superAdminUsernames
    .map((username) => html`- <b>${username}</b>`)
    .join("\n");

  const stats = [
    ["Total users", adminData.total_users],
    ["Total channels", adminData.total_channels],
    ["Total channel users", adminData.total_channel_users],
    ["Total tracks", adminData.total_tracks],
    ["Total subscriptions", adminData.total_subscriptions],
    ["Total contests", adminData.total_contests],
    ["Total contest notifications", adminData.total_contest_notifications],
  ]
    .map(([label, value]) => html`- ${label}: <b>${value}</b>`)
    .join("\n");

  const jobs = adminData.scheduled_jobs
    .map(
      (job) =>
        html`- <b>${job.id}</b> — next run: <code>${humanizeTimestamp(job.next_run_at)}</code>`,
    )
    .join("\n");

  return html`
    🛡️ <b>Superadmins:</b>
    ${raw(superAdmins)}

    💬 Channel ID: <code>${chatId}</code>
    👥 Users in channel: <b>${channelUserCount}</b>

    📊 <b>Statistics:</b>
    ${raw(stats)}

    👤 Oldest updated: <b>${adminData.oldest_updated_user ?? "-"}</b>
    🕐 At: <code>${humanizeTimestamp(adminData.oldest_updated_at)}</code>

    ⏰ <b>Scheduled jobs:</b>
    ${raw(jobs)}
  `;
}

export function formatMyRank(rank: RankResponse): string {
  const {
    leetcode_username,
    solved,
    solved_cml,
    placement,
    nearest_above,
    solved_to_next,
    last_refreshed,
  } = rank;

  const parts = [html`Placement: <b>#${String(placement)}</b> 🏆`];

  if (leetcode_username) {
    parts.push(html`Username: <b>${leetcode_username}</b>`);
  }

  if (solved !== undefined && solved_cml !== undefined) {
    parts.push(html`Solved: <b>${solved}</b> (${solved_cml} cumulative)`);
  }

  if (last_refreshed) {
    parts.push(
      html`🕐 Last refreshed: <b>${humanizeTimestamp(last_refreshed)}</b>`,
    );
  }

  if (nearest_above) {
    parts.push(
      `\n${html`⬆️ User ahead: <b>${nearest_above.username}</b> — <b>${nearest_above.solved}</b> solved (${nearest_above.solved_cml} cumulative)`}`,
    );
  }

  if (solved_to_next !== undefined) {
    parts.push(
      `\n${html`🎯 Problems needed to advance: <b>${solved_to_next}</b>`}`,
    );
  }

  parts.push(
    `\n<blockquote>💡 You can change your tracked username with: <b>/track username</b>.</blockquote>`,
  );

  return parts.join("\n");
}

export function formatRatingCmlHeader(): string {
  return html`
    Cumulative Rating  🔥
    🟢 Easy - ${CML_EASY_POINTS} points
    🟡 Medium - ${CML_MEDIUM_POINTS} points
    🔴 Hard - ${CML_HARD_POINTS} points
  `;
}

export function formatActivityHeader(periodLabel: string): string {
  return html`
    Activity - Last ${periodLabel}  📈
    ${raw(ACTIVITY_DATA_WARNING)}
  `;
}

export function formatActivityPickerText(): string {
  return html`
    📈 Select a period to view solved problems:

    ${raw(ACTIVITY_DATA_WARNING)}
  `;
}

export function formatProfile(user: User): string {
  const name = user.data?.profile?.realName ?? user.username;
  const solved = user.data?.submitStats?.acSubmissionNum ?? [];
  const total = user.data?.submitStats?.totalSubmissionNum ?? [];

  return html`
    <b>${name}</b> - https://leetcode.com/${user.username}

    Solved Problems:
    🟢 Easy - <b>${getDifficultyCount(solved, "Easy")}</b>
    🟡 Medium - <b>${getDifficultyCount(solved, "Medium")}</b>
    🔴 Hard - <b>${getDifficultyCount(solved, "Hard")}</b>
    🔵 All - <b>${getDifficultyCount(solved, "All")} / ${getDifficultyCount(total, "All")}</b>
    🔷 Cumulative - <b>${user.solved_cml}</b>
    📈 Last 90 days - <b>${user.solved_last_90_days ?? 0}</b>

    📅 Active days (Last 90D): <b>${user.active_days_last_90 ?? 0} / 90</b>
    🕐 Last refreshed: <b>${humanizeTimestamp(user.updated_at)}</b>
  `;
}

export function formatLangStats(
  username: string,
  stats: Array<{ languageName: string; problemsSolved: number }>,
): string {
  const rows = [...stats]
    .sort((a, b) => b.problemsSolved - a.problemsSolved)
    .map((s) => html`- <b>${s.languageName}</b> ${s.problemsSolved}`)
    .join("\n");

  return html`
    👨‍💻 Problems solved by ${raw(boldUsername(username))} in:

    ${raw(rows)}
  `;
}
