// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { appLink } from "@/lib/assistant";
import { MANUAL } from "@/lib/manual";
import { markdownLinks } from "@/lib/mini-markdown";

// The user manual (content/manual) is the help center and the assistant's
// knowledge: every topic exists, links only to the app's screens and keeps
// to the small markdown the app renders.
const dir = join(import.meta.dirname, "..", "content", "manual");
const read = (slug: string) => readFileSync(join(dir, `${slug}.md`), "utf8");
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const LINE_BREAK = /\r?\n/;
// h1, tables, HTML, code, quotes and nested lists: not rendered.
const NOT_ALLOWED = /^(# |\||<|```|>\s|\s+[-*] )/;
const SPACES = /\s+/;

describe("user manual", () => {
  test("one file per topic, no strays", () => {
    const files = readdirSync(dir).filter((file) => file.endsWith(".md"));
    expect(files.sort()).toEqual(
      MANUAL.map((entry) => `${entry.slug}.md`).sort()
    );
  });

  for (const entry of MANUAL) {
    test(`«${entry.title}» keeps to the rules`, () => {
      const body = read(entry.slug);
      expect(body.trim().length).toBeGreaterThan(500);

      for (const link of markdownLinks(body)) {
        expect(
          appLink(link.href),
          `${entry.slug}: ${link.href}`
        ).not.toBeNull();
      }

      const lines = body.split(LINE_BREAK);
      for (const line of lines) {
        expect(line, `${entry.slug}: «${line}»`).not.toMatch(NOT_ALLOWED);
      }

      expect(CJK.test(body)).toBe(false);
    });
  }

  test("the whole manual fits one prompt comfortably", () => {
    const words = MANUAL.map((entry) => read(entry.slug))
      .join(" ")
      .split(SPACES).length;
    expect(words).toBeLessThan(40_000);
  });
});
