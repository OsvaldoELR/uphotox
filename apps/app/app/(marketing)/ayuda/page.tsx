import { ArrowRightIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MANUAL } from "@/lib/manual";
import { publicPageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = publicPageMetadata({
  title: "Centro de ayuda · Uphotox",
  description:
    "Cómo se usa Uphotox: tableros, agenda, formulario de reserva, galerías, marketing, equipo y tu plan.",
});

/** The user manual's index (content/manual), public. */
const HelpCenter = () => (
  <div className="mx-auto max-w-5xl px-4 py-12 md:px-8 md:py-16">
    <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.01em] md:text-4xl">
      Centro de ayuda
    </h1>
    <p className="mt-3 max-w-2xl text-muted-foreground leading-relaxed">
      Todo lo que hace Uphotox, pantalla por pantalla. Dentro de la app, el
      botón «Ayuda» del menú responde tus preguntas y te lleva a cada pantalla.
    </p>
    <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {MANUAL.map((topic) => (
        <li key={topic.slug}>
          <Link
            className="group grid h-full gap-2 border bg-card p-5 transition-colors hover:border-signal-ink/40"
            data-help-topic={topic.slug}
            href={`/ayuda/${topic.slug}`}
          >
            <span className="flex items-center justify-between gap-2 font-bold font-mono text-sm uppercase tracking-[0.12em]">
              {topic.title}
              <ArrowRightIcon className="size-4 text-signal-ink transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="text-muted-foreground text-sm leading-relaxed">
              {topic.description}
            </span>
          </Link>
        </li>
      ))}
    </ul>
    <p className="mt-10 text-muted-foreground text-sm">
      ¿No encuentras lo que buscas? Escríbenos a{" "}
      <a
        className="text-signal-ink hover:underline"
        href={`mailto:${SITE.email}`}
      >
        {SITE.email}
      </a>
      .
    </p>
  </div>
);

export default HelpCenter;
