import { escapeHtml } from "./format";

export interface RawHtml {
  readonly __rawHtml: string;
}

export type HtmlValue = string | number | RawHtml;

export function raw(value: string): RawHtml {
  return { __rawHtml: value };
}

function formatValue(value: HtmlValue): string {
  if (typeof value === "object") {
    return value.__rawHtml;
  }
  return escapeHtml(String(value));
}

function dedent(text: string): string {
  const trimmed = text.replace(/^\n/, "").replace(/\n[ \t]*$/, "");
  const lines = trimmed.split("\n");
  const indents = lines
    .filter((line) => line.trim().length > 0)
    .map((line) => line.length - line.trimStart().length);
  const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(minIndent)).join("\n");
}

/**
 * Tagged template literal for Telegram HTML messages:
 * - Auto-dedents multi-line templates so they stay readable in indented code.
 * - Auto-escapes every interpolated string/number via escapeHtml.
 * - Use raw(...) to opt out of escaping for trusted pre-formatted HTML.
 */
export function html(
  strings: TemplateStringsArray,
  ...values: HtmlValue[]
): string {
  let skeleton = strings[0];
  for (let i = 0; i < values.length; i++) {
    skeleton += `\uE000${i}\uE001${strings[i + 1]}`;
  }

  return dedent(skeleton).replace(/\uE000(\d+)\uE001/g, (_match, index) =>
    formatValue(values[Number(index)]),
  );
}
