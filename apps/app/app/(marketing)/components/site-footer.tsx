import Link from "next/link";
import { SITE } from "@/lib/site";

export const SiteFooter = () => (
  <footer className="border-t">
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-muted-foreground text-sm md:flex-row md:items-center md:justify-between md:px-8">
      <p>
        © {new Date().getFullYear()} {SITE.company}. Uphotox es un producto de
        Upgradix.
      </p>
      <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
        <Link className="hover:text-foreground" href="/ayuda">
          Ayuda
        </Link>
        <Link className="hover:text-foreground" href="/terminos">
          Términos de uso
        </Link>
        <Link className="hover:text-foreground" href="/privacidad">
          Privacidad
        </Link>
        <a className="hover:text-foreground" href={`mailto:${SITE.email}`}>
          {SITE.email}
        </a>
      </nav>
    </div>
  </footer>
);
