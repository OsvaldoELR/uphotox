// The small markdown the user manual and the help assistant's answers are
// written in: `## ` / `### ` headings, paragraphs, `- ` and `1. ` lists,
// **bold** and [links](/route). Parsed into plain data (never HTML), so the
// page renders text only and decides itself which links are real. Anything
// else stays as text.

export type Inline =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "bold"; readonly text: string }
  | { readonly href: string; readonly kind: "link"; readonly text: string };

export type Block =
  | {
      readonly inlines: readonly Inline[];
      readonly kind: "heading";
      readonly level: 2 | 3;
    }
  | { readonly inlines: readonly Inline[]; readonly kind: "paragraph" }
  | {
      readonly items: readonly (readonly Inline[])[];
      readonly kind: "list";
      readonly ordered: boolean;
    };

const INLINE = /\*\*([^*]+?)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** One line of text: bold and links; everything else as written. */
export const parseInline = (text: string): Inline[] => {
  const inlines: Inline[] = [];
  let last = 0;

  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;

    if (index > last) {
      inlines.push({ kind: "text", text: text.slice(last, index) });
    }

    if (match[1] === undefined) {
      inlines.push({
        kind: "link",
        text: match[2] ?? "",
        href: match[3] ?? "",
      });
    } else {
      inlines.push({ kind: "bold", text: match[1] });
    }

    last = index + match[0].length;
  }

  if (last < text.length) {
    inlines.push({ kind: "text", text: text.slice(last) });
  }

  return inlines;
};

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const INDENTED = /^\s/;
const LINE_BREAK = /\r\n?/g;

/** Blocks being built while the lines are read. */
const builder = () => {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { items: Inline[][]; ordered: boolean } | null = null;

  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({
        kind: "paragraph",
        inlines: parseInline(paragraph.join(" ")),
      });
      paragraph = [];
    }

    if (list) {
      blocks.push({ kind: "list", ordered: list.ordered, items: list.items });
      list = null;
    }
  };

  return {
    blocks,
    flush,
    heading: (marks: string, text: string) => {
      flush();
      blocks.push({
        kind: "heading",
        level: marks.length <= 2 ? 2 : 3,
        inlines: parseInline(text),
      });
    },
    item: (text: string, ordered: boolean) => {
      if (paragraph.length > 0 || (list && list.ordered !== ordered)) {
        flush();
      }

      list ??= { ordered, items: [] };
      list.items.push(parseInline(text));
    },
    /** A wrapped line of the last list item; false when there is no list. */
    continueItem: (text: string) => {
      const last = list?.items.at(-1);

      if (!(list && last)) {
        return false;
      }

      list.items[list.items.length - 1] = [...last, ...parseInline(` ${text}`)];
      return true;
    },
    line: (text: string) => {
      if (list) {
        flush();
      }

      paragraph.push(text);
    },
  };
};

export const parseMarkdown = (source: string): Block[] => {
  const build = builder();

  for (const raw of source.replace(LINE_BREAK, "\n").split("\n")) {
    const line = raw.trim();
    const heading = HEADING.exec(line);
    const bullet = BULLET.exec(raw);
    const numbered = bullet ? null : NUMBERED.exec(raw);

    if (!line || line.startsWith("```")) {
      build.flush();
    } else if (heading) {
      build.heading(heading[1] ?? "##", heading[2] ?? "");
    } else if (bullet || numbered) {
      build.item((bullet ?? numbered)?.[1] ?? "", Boolean(numbered));
    } else if (!(INDENTED.test(raw) && build.continueItem(line))) {
      build.line(line);
    }
  }

  build.flush();
  return build.blocks;
};

/** Every link of a text, in order (for the manual's link check). */
export const markdownLinks = (source: string) =>
  [...source.matchAll(INLINE)]
    .filter((match) => match[1] === undefined)
    .map((match) => ({ text: match[2] ?? "", href: match[3] ?? "" }));
