import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { appLink } from "@/lib/site";

export const SiteHeader = () => (
  <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8">
      <Link aria-label="Uphotox, inicio" href="/inicio">
        <BrandLogo />
      </Link>
      <nav aria-label="Principal" className="flex items-center gap-1 sm:gap-3">
        <Link
          className="hidden px-2 py-1 text-muted-foreground text-sm hover:text-foreground sm:block"
          href="/inicio#precio"
        >
          Precio
        </Link>
        <Link
          className="hidden px-2 py-1 text-muted-foreground text-sm hover:text-foreground sm:block"
          href="/inicio#preguntas"
        >
          Preguntas
        </Link>
        <a
          className="px-2 py-1 text-muted-foreground text-sm hover:text-foreground"
          href={appLink("/sign-in")}
        >
          Entrar
        </a>
        <Button asChild size="sm">
          <a href={appLink("/sign-up")}>Probar gratis</a>
        </Button>
      </nav>
    </div>
  </header>
);
