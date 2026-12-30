import { describe, expect, it } from "vitest";
import { html, raw } from "./html";

describe("html tagged template", () => {
  it("dedents multi-line templates and preserves blank lines", () => {
    const out = html`
      <b>Header</b>

      Line 1
        Indented line
    `;

    expect(out).toBe("<b>Header</b>\n\nLine 1\n  Indented line");
  });

  it("auto-escapes interpolated strings and formats numbers", () => {
    const name = '<script>"Alice" & Bob</script>';
    const count = 42;

    expect(html`<b>${name}</b> - ${count}`).toBe(
      "<b>&lt;script&gt;&quot;Alice&quot; &amp; Bob&lt;/script&gt;</b> - 42",
    );
  });

  it("embeds raw() values verbatim without breaking indentation", () => {
    const list = ["- <b>one</b>", "- <b>two</b>"].join("\n");
    const out = html`
      Items:
      ${raw(list)}
    `;

    expect(out).toBe("Items:\n- <b>one</b>\n- <b>two</b>");
  });

  it("handles empty templates", () => {
    expect(html``).toBe("");
  });
});
