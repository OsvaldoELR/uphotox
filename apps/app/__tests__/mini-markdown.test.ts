import { describe, expect, test } from "vitest";
import { markdownLinks, parseInline, parseMarkdown } from "@/lib/mini-markdown";

describe("mini markdown", () => {
  test("bold and links inside text", () => {
    expect(parseInline("Ve a [Agenda](/agenda) y pulsa **Nueva**.")).toEqual([
      { kind: "text", text: "Ve a " },
      { kind: "link", text: "Agenda", href: "/agenda" },
      { kind: "text", text: " y pulsa " },
      { kind: "bold", text: "Nueva" },
      { kind: "text", text: "." },
    ]);
  });

  test("headings, paragraphs and lists", () => {
    const blocks = parseMarkdown(
      "Intro\nsigue.\n\n## Paso\n\n1. Uno\n2. Dos\n   largo\n- Punto\n\n# Grande\n#### Chico"
    );
    expect(blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "heading",
      "list",
      "list",
      "heading",
      "heading",
    ]);
    expect(blocks[0]).toEqual({
      kind: "paragraph",
      inlines: [{ kind: "text", text: "Intro sigue." }],
    });
    const ordered = blocks[2];
    expect(ordered?.kind === "list" && ordered.ordered).toBe(true);
    expect(ordered?.kind === "list" && ordered.items[1]).toEqual([
      { kind: "text", text: "Dos" },
      { kind: "text", text: " largo" },
    ]);
    expect(blocks[4]?.kind === "heading" && blocks[4].level).toBe(2);
    expect(blocks[5]?.kind === "heading" && blocks[5].level).toBe(3);
  });

  test("HTML and anything else stays text", () => {
    const blocks = parseMarkdown("<script>alert(1)</script>\n```\ncode\n```");
    expect(blocks).toEqual([
      {
        kind: "paragraph",
        inlines: [{ kind: "text", text: "<script>alert(1)</script>" }],
      },
      { kind: "paragraph", inlines: [{ kind: "text", text: "code" }] },
    ]);
  });

  test("links of a text", () => {
    expect(markdownLinks("[a](/x) **b** [c](https://y.z)")).toEqual([
      { text: "a", href: "/x" },
      { text: "c", href: "https://y.z" },
    ]);
  });
});
