import type { ReactNode } from "react";

/** A legal document: title, last update and its sections. */
export const LegalPage = ({
  children,
  title,
  updated,
}: {
  readonly children: ReactNode;
  readonly title: string;
  readonly updated: string;
}) => (
  <article className="mx-auto max-w-3xl px-4 py-12 md:px-8 md:py-16">
    <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.01em] md:text-4xl">
      {title}
    </h1>
    <p className="mt-2 text-muted-foreground text-sm">
      Última actualización: {updated}
    </p>
    <div className="mt-10 flex flex-col gap-8 leading-relaxed [&_h2]:mb-2 [&_h2]:font-bold [&_h2]:text-lg [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-3 [&_ul]:mt-2 [&_ul]:grid [&_ul]:gap-1.5">
      {children}
    </div>
  </article>
);
