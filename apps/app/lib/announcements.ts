// Platform announcements (CLAUDE.md «Platform panel»): the bar Uphotox puts
// at the top of the client pages of every studio. Pure rules, tested.

export const ANNOUNCEMENT_PLACEMENTS = [
  { key: "gallery", label: "Galerías" },
  { key: "booking", label: "Formulario de reserva" },
] as const;

export type AnnouncementPlacement =
  (typeof ANNOUNCEMENT_PLACEMENTS)[number]["key"];

export const isPlacement = (value: string): value is AnnouncementPlacement =>
  ANNOUNCEMENT_PLACEMENTS.some((placement) => placement.key === value);

export const MAX_ANNOUNCEMENT_MESSAGE = 160;
export const MAX_ANNOUNCEMENT_LABEL = 40;
/** At most this many announcements scroll in one bar. */
export const MAX_ANNOUNCEMENTS_SHOWN = 3;
export const DEFAULT_LINK_LABEL = "Saber más";

export interface AnnouncementRow {
  readonly enabled: boolean;
  readonly ends_at: string | null;
  readonly id: number;
  readonly link_label: string | null;
  readonly link_url: string | null;
  readonly message: string;
  readonly placements: readonly string[];
  readonly starts_at: string | null;
  readonly studio_ids: readonly number[] | null;
}

export type AnnouncementState = "off" | "scheduled" | "live" | "ended";

export const ANNOUNCEMENT_STATE_LABELS: Record<AnnouncementState, string> = {
  off: "Apagado",
  scheduled: "Programado",
  live: "Activo",
  ended: "Terminado",
};

export const announcementState = (
  row: Pick<AnnouncementRow, "enabled" | "ends_at" | "starts_at">,
  now: Date = new Date()
): AnnouncementState => {
  if (!row.enabled) {
    return "off";
  }

  if (row.ends_at && Date.parse(row.ends_at) <= now.getTime()) {
    return "ended";
  }

  if (row.starts_at && Date.parse(row.starts_at) > now.getTime()) {
    return "scheduled";
  }

  return "live";
};

/** What one bar shows, ready for the page. */
export interface ShownAnnouncement {
  /** Click-counting link (/a/<id>?p=…), or null without a link. */
  readonly href: string | null;
  readonly id: number;
  readonly linkLabel: string;
  readonly message: string;
}

/**
 * The announcements live now for this page of this studio, newest first
 * (higher id), at most MAX_ANNOUNCEMENTS_SHOWN.
 */
export const visibleAnnouncements = (
  rows: readonly AnnouncementRow[],
  {
    now = new Date(),
    placement,
    studioId,
  }: {
    readonly now?: Date;
    readonly placement: AnnouncementPlacement;
    readonly studioId: number;
  }
): ShownAnnouncement[] =>
  rows
    .filter(
      (row) =>
        announcementState(row, now) === "live" &&
        row.placements.includes(placement) &&
        (row.studio_ids === null || row.studio_ids.includes(studioId))
    )
    .sort((a, b) => b.id - a.id)
    .slice(0, MAX_ANNOUNCEMENTS_SHOWN)
    .map((row) => ({
      id: row.id,
      message: row.message.trim(),
      linkLabel: row.link_label?.trim() || DEFAULT_LINK_LABEL,
      href: row.link_url ? `/a/${row.id}?p=${placement}` : null,
    }));

/** An https link with a host, or null (what the link field accepts). */
export const cleanLink = (value: string) => {
  const text = value.trim();

  if (!text) {
    return null;
  }

  try {
    const url = new URL(text.includes("://") ? text : `https://${text}`);
    return url.protocol === "https:" && url.hostname.includes(".")
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

/**
 * Where a click goes: the announcement's link with UTM tags, so the
 * visits show up in the advertiser's analytics. Tags already in the link
 * are kept.
 */
export const trackedUrl = (
  link: string,
  { id, placement }: { readonly id: number; readonly placement: string }
) => {
  const url = new URL(link);
  const tags: Record<string, string> = {
    utm_source: "uphotox",
    utm_medium: isPlacement(placement) ? placement : "uphotox",
    utm_campaign: `anuncio-${id}`,
  };

  for (const [key, value] of Object.entries(tags)) {
    if (!url.searchParams.has(key)) {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
};

/** Seconds one loop of the marquee takes: slow enough to read. */
export const marqueeSeconds = (text: string) =>
  Math.min(60, Math.max(18, Math.round(text.length * 0.28)));
