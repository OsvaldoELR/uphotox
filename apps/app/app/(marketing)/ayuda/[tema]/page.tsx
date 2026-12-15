import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MarkdownText } from "@/components/markdown-text";
import { env } from "@/env";
import { MANUAL, manualEntry } from "@/lib/manual";
import { loadManual } from "@/lib/manual-data";
import { publicPageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

interface TopicPageProperties {
  readonly params: Promise<{ tema: string }>;
}

export const generateMetadata = async ({
  params,
}: TopicPageProperties): Promise<Metadata> => {
  const entry = manualEntry((await params).tema);

  return publicPageMetadata({
    title: entry
      ? `${entry.title} · Ayuda de Uphotox`
      : "Centro de ayuda · Uphotox",
    description: entry?.description ?? "Cómo se usa Uphotox.",
  });
};

/** One topic of the user manual, public (links go to the app's screens). */
const TopicPage = async ({ params }: TopicPageProperties) => {
  const { tema } = await params;
  const index = MANUAL.findIndex((entry) => entry.slug === tema);

  const topic = index === -1 ? undefined : (await loadManual())[index];

  // An old or mistyped topic: the index has them all.
  if (!topic) {
    redirect("/ayuda");
  }

  const previous = MANUAL[index - 1];
  const next = MANUAL[index + 1];

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[14rem_1fr] md:px-8 md:py-16">
      <nav aria-label="Temas de ayuda" className="hidden md:block">
        <Link
          className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em] hover:underline"
          href="/ayuda"
        >
          Centro de ayuda
        </Link>
        <ul className="mt-4 grid gap-1 text-sm">
          {MANUAL.map((entry) => (
            <li key={entry.slug}>
              <Link
                aria-current={entry.slug === tema ? "page" : undefined}
                className="block border-transparent border-l-2 py-1 pl-3 text-muted-foreground hover:text-foreground aria-[current=page]:border-signal-ink aria-[current=page]:font-medium aria-[current=page]:text-foreground"
                href={`/ayuda/${entry.slug}`}
              >
                {entry.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 max-w-3xl" data-help-article={topic.slug}>
        <Link
          className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em] hover:underline md:hidden"
          href="/ayuda"
        >
          ← Centro de ayuda
        </Link>
        <h1 className="mt-2 font-black font-mono text-3xl uppercase tracking-[-0.01em] md:mt-0 md:text-4xl">
          {topic.title}
        </h1>
        <p className="mt-2 text-muted-foreground">{topic.description}</p>
        <MarkdownText
          className="mt-8 gap-4 text-base [&_h2]:mt-8 [&_h2]:text-base"
          linkBase={env.NEXT_PUBLIC_APP_URL}
          source={topic.body}
        />
        <nav
          aria-label="Más temas"
          className="mt-12 flex flex-wrap justify-between gap-4 border-t pt-6 text-sm"
        >
          {previous ? (
            <Link
              className="inline-flex items-center gap-2 text-signal-ink hover:underline"
              href={`/ayuda/${previous.slug}`}
            >
              <ArrowLeftIcon className="size-4" />
              {previous.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              className="inline-flex items-center gap-2 text-signal-ink hover:underline"
              href={`/ayuda/${next.slug}`}
            >
              {next.title}
              <ArrowRightIcon className="size-4" />
            </Link>
          )}
        </nav>
        <p className="mt-8 text-muted-foreground text-sm">
          ¿Algo no funciona como dice aquí? Escríbenos a{" "}
          <a
            className="text-signal-ink hover:underline"
            href={`mailto:${SITE.email}`}
          >
            {SITE.email}
          </a>
          .
        </p>
      </article>
    </div>
  );
};

export default TopicPage;
