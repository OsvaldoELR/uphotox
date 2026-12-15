"use client";

import { Input } from "@repo/design-system/components/ui/input";
import { cn } from "@repo/design-system/lib/utils";
import { ChevronRightIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { GalleryStateChip } from "@/components/gallery-state-chip";
import {
  GALLERY_FILTERS,
  type GalleryFilter,
  type GalleryListItem,
  matchesFilter,
  matchesSearch,
} from "@/lib/gallery-list";

export interface GalleryRow extends GalleryListItem {
  readonly clientName: string;
  /** «Caduca el 3 dic», «Elegida el 2 nov»… (formatted on the server). */
  readonly dateLine: string;
  readonly id: number;
  readonly photos: number;
  readonly picked: number;
  readonly title: string;
}

const tab =
  "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors";

const badge =
  "whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em]";

/** Keeps the filter in the address so it survives a reload or a shared link. */
const rememberFilter = (filter: GalleryFilter) => {
  const url = new URL(window.location.href);

  if (filter === "all") {
    url.searchParams.delete("filtro");
  } else {
    url.searchParams.set("filtro", filter);
  }

  window.history.replaceState(null, "", url);
};

const RowBadges = ({ row }: { readonly row: GalleryRow }) => (
  <>
    {row.fullGallery === "requested" ? (
      <span className={cn(badge, "border-flare/40 text-flare")}>
        Galería completa · por entregar
      </span>
    ) : null}
    {row.fullGallery === "delivered" ? (
      <span className={cn(badge, "border-signal-ink/30 text-signal-ink")}>
        Galería completa · entregada
      </span>
    ) : null}
    {row.extras > 0 ? (
      <span className={cn(badge, "text-muted-foreground")}>
        +{row.extras} {row.extras === 1 ? "extra" : "extras"}
      </span>
    ) : null}
    {row.hasProducts ? (
      <span className={cn(badge, "text-muted-foreground")}>Libro o canvas</span>
    ) : null}
  </>
);

/**
 * The studio's galleries with filters (state, expiring links, extras,
 * book/canvas, full gallery asked or delivered) and a search by client or
 * session.
 */
export const GalleryList = ({
  initialFilter,
  rows,
}: {
  readonly initialFilter: GalleryFilter;
  readonly rows: readonly GalleryRow[];
}) => {
  const [filter, setFilter] = useState<GalleryFilter>(initialFilter);
  const [query, setQuery] = useState("");
  const visible = rows.filter(
    (row) => matchesFilter(row, filter) && matchesSearch(row, query)
  );

  const choose = (next: GalleryFilter) => {
    setFilter(next);
    rememberFilter(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3" data-tour="gallery-search">
        <div className="relative max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Buscar por cliente o sesión"
            className="pl-9"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por cliente o sesión"
            value={query}
          />
        </div>
        {/* Phones: one row that scrolls sideways, like the board tabs. */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {GALLERY_FILTERS.map((option) => {
            const count = rows.filter((row) =>
              matchesFilter(row, option.key)
            ).length;
            const active = option.key === filter;

            return (
              <button
                aria-pressed={active}
                className={cn(
                  tab,
                  "shrink-0",
                  active
                    ? "border-signal-ink bg-signal/15 text-signal-ink"
                    : "bg-card text-muted-foreground hover:bg-accent",
                  count === 0 && !active && "opacity-50"
                )}
                key={option.key}
                onClick={() => choose(option.key)}
                type="button"
              >
                {option.label} · {count}
              </button>
            );
          })}
        </div>
      </div>

      {visible.length > 0 ? (
        <ul className="divide-y border bg-card" data-tour="gallery-list">
          {visible.map((row) => (
            <li key={row.id}>
              <Link
                className="flex w-full items-center gap-3 px-4 py-3 transition-colors hover:bg-accent sm:gap-4"
                href={`/galerias/${row.id}`}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-medium text-sm">
                      {row.title}
                    </span>
                    <span className="truncate text-muted-foreground text-xs">
                      {row.clientName}
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <RowBadges row={row} />
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:shrink-0 sm:flex-col sm:items-end sm:gap-1 sm:text-right">
                    <GalleryStateChip state={row.state} />
                    <span className="font-mono text-[10px] text-muted-foreground uppercase tabular-nums tracking-[0.12em]">
                      {row.photos} fotos
                      {row.picked > 0 && ` · ${row.picked} elegidas`} ·{" "}
                      {row.dateLine}
                    </span>
                  </span>
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
          Ninguna galería coincide con este filtro
          {query.trim() ? " y esta búsqueda" : ""}.
        </p>
      )}
    </div>
  );
};
