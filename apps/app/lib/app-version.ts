/**
 * «Hay una versión nueva»: every deploy bakes its build (the git commit on
 * Vercel, "dev" locally; next.config.ts) into both the page's JavaScript and
 * the server. /api/version answers with the server's build and its news; a
 * page whose build differs is an older version left open in a tab, and
 * components/update-notice.tsx offers to reload it. Tested in
 * __tests__/app-version.test.ts.
 */

export interface ReleaseNews {
  /** Short sentences for the studios, in their words (no internals). */
  readonly items: readonly string[];
  /** Root package.json version of the release these lines describe. */
  readonly release: string;
}

/**
 * What the latest release brings, shown in the notice of open tabs. Update it
 * with every release that changes something the studios see (CLAUDE.md,
 * Releases); a release with nothing new for them keeps the previous one, and
 * the notice then says only that there is a new version.
 */
export const LATEST_NEWS: ReleaseNews = {
  release: "0.45.2",
  items: [
    "Todas las pantallas tienen ya su «Guía», también las de Ajustes: sale sola la primera vez y la repites con el botón de arriba.",
    "Al crear una sesión en la Agenda eliges quién la hace. Si esa persona ya está ocupada a esa hora, te avisa, y su nombre sale en cada cita.",
    "Escribe el nombre, el teléfono o el correo y elige un cliente que ya tienes, sin volver a poner sus datos.",
  ],
};

export interface VersionInfo {
  readonly build: string;
  readonly news: ReleaseNews | null;
}

/** The build baked into this bundle (and into the server's). */
export const currentBuild = () => process.env.NEXT_PUBLIC_APP_BUILD ?? "dev";

const MAX_ITEMS = 5;
const MAX_ITEM_LENGTH = 300;

/** Reads /api/version's answer; anything unexpected gives null. */
export const readVersionInfo = (value: unknown): VersionInfo | null => {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const { build, news } = value as Record<string, unknown>;

  if (typeof build !== "string" || build.length === 0 || build.length > 100) {
    return null;
  }

  let cleanNews: ReleaseNews | null = null;

  if (typeof news === "object" && news !== null) {
    const { items, release } = news as Record<string, unknown>;

    if (typeof release === "string" && Array.isArray(items)) {
      const lines = items
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, MAX_ITEM_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_ITEMS);
      cleanNews = { release: release.slice(0, 20), items: lines };
    }
  }

  return { build, news: cleanNews };
};

export interface UpdateNotice {
  /** The server's build: dismissing hides the notice until a newer one. */
  readonly build: string;
  /** What is new, when the release brings lines this page has not seen. */
  readonly items: readonly string[];
}

/**
 * Null while this page runs the server's build. Otherwise the notice, with
 * the server's news only when they are newer than the ones this page knows.
 */
export const updateNotice = (
  page: { readonly build: string; readonly news: ReleaseNews },
  server: VersionInfo | null
): UpdateNotice | null => {
  if (!server || server.build === page.build) {
    return null;
  }

  const fresh = server.news && server.news.release !== page.news.release;

  return {
    build: server.build,
    items: fresh ? (server.news?.items ?? []) : [],
  };
};
