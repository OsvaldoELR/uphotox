import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { Fragment } from "react";
import { appLink } from "@/lib/assistant";
import { type Inline, parseMarkdown } from "@/lib/mini-markdown";

interface MarkdownTextProperties {
  readonly className?: string;
  /**
   * Public pages on another domain (uphotox.com/ayuda): links are plain
   * anchors to the app's own address.
   */
  readonly linkBase?: string;
  /**
   * The studio's modules: a link to a screen it does not have becomes text.
   * Omit it on public pages (every screen of the app is linked).
   */
  readonly modules?: readonly string[];
  /** Called when one of its links is followed (the chat closes itself). */
  readonly onLink?: () => void;
  readonly source: string;
}

const LINK =
  "font-medium text-signal-ink underline decoration-signal-ink/40 underline-offset-2 hover:decoration-signal-ink";

const Inlines = ({
  inlines,
  linkBase,
  modules,
  onLink,
}: {
  readonly inlines: readonly Inline[];
  readonly linkBase?: string;
  readonly modules?: readonly string[];
  readonly onLink?: () => void;
}) =>
  inlines.map((inline, index) => {
    const key = `${index}-${inline.kind}`;

    if (inline.kind === "bold") {
      return (
        <strong className="font-semibold text-foreground" key={key}>
          {inline.text}
        </strong>
      );
    }

    if (inline.kind === "link") {
      // Only the app's own screens are links; anything else stays text.
      const link = appLink(inline.href, modules);

      if (!link) {
        return <Fragment key={key}>{inline.text}</Fragment>;
      }

      return linkBase === undefined ? (
        <Link className={LINK} href={link.href} key={key} onClick={onLink}>
          {inline.text}
        </Link>
      ) : (
        <a className={LINK} href={`${linkBase}${link.href}`} key={key}>
          {inline.text}
        </a>
      );
    }

    return <Fragment key={key}>{inline.text}</Fragment>;
  });

/**
 * The user manual's and the assistant's small markdown (lib/mini-markdown),
 * as plain React: never HTML from the text.
 */
export const MarkdownText = ({
  className,
  linkBase,
  modules,
  onLink,
  source,
}: MarkdownTextProperties) => (
  <div className={cn("grid gap-3 text-sm leading-relaxed", className)}>
    {parseMarkdown(source).map((block, index) => {
      const key = `${index}-${block.kind}`;

      if (block.kind === "heading") {
        return block.level === 2 ? (
          <h2
            className="mt-3 font-bold font-mono text-foreground text-sm uppercase tracking-[0.12em] first:mt-0"
            key={key}
          >
            <Inlines
              inlines={block.inlines}
              linkBase={linkBase}
              modules={modules}
              onLink={onLink}
            />
          </h2>
        ) : (
          <h3
            className="mt-1 font-semibold text-foreground text-sm first:mt-0"
            key={key}
          >
            <Inlines
              inlines={block.inlines}
              linkBase={linkBase}
              modules={modules}
              onLink={onLink}
            />
          </h3>
        );
      }

      if (block.kind === "list") {
        const List = block.ordered ? "ol" : "ul";

        return (
          <List
            className={cn(
              "grid gap-1.5 pl-5",
              block.ordered
                ? "list-decimal marker:font-mono marker:text-signal-ink marker:text-xs"
                : "list-disc marker:text-signal-ink"
            )}
            key={key}
          >
            {block.items.map((item, itemIndex) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static text
              <li className="pl-1" key={itemIndex}>
                <Inlines
                  inlines={item}
                  linkBase={linkBase}
                  modules={modules}
                  onLink={onLink}
                />
              </li>
            ))}
          </List>
        );
      }

      return (
        <p key={key}>
          <Inlines
            inlines={block.inlines}
            linkBase={linkBase}
            modules={modules}
            onLink={onLink}
          />
        </p>
      );
    })}
  </div>
);
