"use client";

import { cn } from "@repo/design-system/lib/utils";
import { CalendarDaysIcon } from "lucide-react";
import { useTimeZone } from "@/components/time-zone";
import {
  type AgendaItem,
  daysBetween,
  entriesOnDay,
  entryTimeText,
  longDay,
  viewRange,
} from "@/lib/calendar";
import { entryClass, entryStyle, HATCH } from "./entry-chip";
import type { TeamMember } from "./types";

const KIND_LABEL = { session: "Sesión", block: "Bloqueo", event: "Evento" };

/** The next 30 days, grouped by day; empty days are skipped. */
export const AgendaList = ({
  boardIds,
  day,
  items,
  onOpen,
  team,
  today,
}: {
  readonly boardIds: readonly number[];
  readonly day: string;
  readonly items: readonly AgendaItem[];
  readonly onOpen: (item: AgendaItem) => void;
  readonly team: readonly TeamMember[];
  readonly today: string;
}) => {
  const timeZone = useTimeZone();
  const { from, to } = viewRange("lista", day);
  const days = daysBetween(from, to)
    .map((cell) => ({
      day: cell,
      entries: entriesOnDay(items, cell, timeZone),
    }))
    .filter((group) => group.entries.length > 0);
  const name = (id: string | null) =>
    team.find((member) => member.id === id)?.name;

  if (days.length === 0) {
    return (
      <div className="grid justify-items-center gap-2 border border-dashed bg-card/60 px-6 py-12 text-center">
        <CalendarDaysIcon className="size-6 text-signal-ink" />
        <p className="font-bold font-mono text-xs uppercase tracking-[0.16em]">
          Nada en estos 30 días
        </p>
        <p className="max-w-sm text-muted-foreground text-sm">
          Pon fecha a una tarjeta o pulsa «Nueva» para añadir una sesión, un
          bloqueo o un evento.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5" data-agenda-grid="lista">
      {days.map((group) => (
        <section className="grid gap-2" key={group.day}>
          <h3
            className={cn(
              "font-bold font-mono text-[11px] uppercase tracking-[0.16em] first-letter:uppercase",
              group.day === today ? "text-signal-ink" : "text-muted-foreground"
            )}
          >
            {group.day === today ? "Hoy · " : ""}
            {longDay(group.day)}
          </h3>
          <ul className="grid gap-1.5">
            {group.entries.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <button
                  className={cn(
                    entryClass(item),
                    "grid w-full grid-cols-[6.5rem_1fr] items-baseline gap-3 px-3 py-2 sm:grid-cols-[8rem_1fr_auto]"
                  )}
                  data-entry={item.kind}
                  data-entry-id={item.id}
                  onClick={() => onOpen(item)}
                  style={{
                    ...entryStyle(item, boardIds),
                    ...(item.kind === "block"
                      ? { backgroundImage: HATCH }
                      : {}),
                  }}
                  type="button"
                >
                  <span className="font-mono text-[11px] tabular-nums">
                    {entryTimeText(item, timeZone)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-sm">
                      {item.title}
                    </span>
                    <span className="block truncate text-muted-foreground text-xs">
                      {[
                        item.clientName !== item.title ? item.clientName : null,
                        item.boardName && item.stageName
                          ? `${item.boardName} · ${item.stageName}`
                          : null,
                        name(item.memberId),
                      ]
                        .filter(Boolean)
                        .join(" · ") || KIND_LABEL[item.kind]}
                    </span>
                  </span>
                  <span className="hidden font-mono text-[10px] text-muted-foreground uppercase tracking-[0.14em] sm:block">
                    {KIND_LABEL[item.kind]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
