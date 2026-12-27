import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const sheet = readFileSync("components/management/management.css", "utf8");

function tokens(selector: string): Record<string, string> {
  const block = sheet.split(selector + " {")[1]?.split("}")[0] ?? "";
  return Object.fromEntries(
    Array.from(block.matchAll(/--([\w-]+):\s*#([\da-f]{3,6});/gi), (match) => [
      match[1],
      match[2],
    ]),
  );
}

function luminance(hex: string) {
  const color = hex.length === 3 ? [...hex].map((x) => x + x).join("") : hex;
  const channel = (start: number) => {
    const v = parseInt(color.slice(start, start + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

const light = tokens(".management");
const dark = { ...light, ...tokens('.management[data-theme="dark"]') };
for (const [theme, palette] of Object.entries({ light, dark })) {
  function contrast(a: string, b: string) {
    const x = luminance(palette[a]!);
    const y = luminance(palette[b]!);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  it(theme + " management text and status indicators meet 4.5:1", () => {
    const pairs = [
      ["ink", "canvas"],
      ["ink", "card"],
      ["muted", "canvas"],
      ["muted", "card"],
      ["action", "card"],
      ["action", "tint"],
      ["on-action", "action"],
      ["warning", "warning-bg"],
      ["critical", "critical-bg"],
      ["nav-text", "nav"],
      ["nav-active", "nav-selected"],
    ] as const;
    for (const [a, b] of pairs) {
      expect(contrast(a, b), a + " on " + b).toBeGreaterThanOrEqual(4.5);
    }
  });

  it(theme + " management focus ring meets 3:1 on shell surfaces", () => {
    for (const background of ["card", "canvas", "nav"]) {
      expect(contrast("focus", background), background).toBeGreaterThanOrEqual(
        3,
      );
    }
  });
}
