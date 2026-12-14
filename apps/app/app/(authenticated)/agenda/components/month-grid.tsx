"use client";

import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { useTimeZone } from "@/components/time-zone";
import {
  type AgendaItem,
  dayHeader,
  entriesOnDay,
  longDay,
  monthWeeks,
} from "@/lib/calendar";
import { EntryChip } from "./entry-chip";

/** Entries a day cell shows before «+N más». */
const SHOWN = 3;

export const MonthGrid = ({
  boardIds,
  day,
  dayHref,
  items,
  onCreate,
  onOpen,
  today,
}: {
  readonly boardIds: readonly number[];
  readonly day: string;
  readonly dayHref: (day: string) => string;
  readonly items: readonly AgendaItem[];
  readonly onCreate: (start: { day: string }) => void;
  readonly onOpen: (item: AgendaItem) => void;
  readonly today: string;
}) => {
  const timeZone = useTimeZone();
  const weeks = monthWeeks(day);
  const month = day.slice(0, 7);

  return (
    <div className="overflow-x-auto border bg-card" data-agenda-grid="mes">
      <div className="min-w-[44rem]">
        <div className="grid grid-cols-7 border-b bg-secondary/60">
          {weeks[0]?.map((cell) => (
            <span
              className="border-l py-2 text-center font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em] first:border-l-0"
              key={cell}
            >
              {dayHeader(cell).weekday}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div
            className="grid grid-cols-7 border-b last:border-b-0"
            key={week[0]}
          >
            {week.map((cell) => {
              const entries = entriesOnDay(items, cell, timeZone);
              const outside = cell.slice(0, 7) !== month;
              return (
                <div
                  className={cn(
                    "relative grid min-h-28 content-start gap-0.5 border-l p-1 first:border-l-0",
                    outside && "bg-secondary/40"
                  )}
                  data-day={cell}
                  key={cell}
                >
                  <button
                    aria-label={`Añadir el ${longDay(cell)}`}
                    className="absolute inset-0 cursor-copy outline-none focus-visible:bg-signal/10"
                    data-add-day={cell}
                    onClick={() => onCreate({ day: cell })}
                    type="button"
                  />
                  <Link
                    className={cn(
                      "relative justify-self-start px-1 font-mono text-xs tabular-nums hover:text-signal-ink",
                      outside && "text-muted-foreground/60",
                      cell === today &&
                        "bg-signal font-black text-foreground hover:text-foreground"
                    )}
                    href={dayHref(cell)}
                  >
                    {dayHeader(cell).number}
                  </Link>
                  {entries.slice(0, SHOWN).map((item) => (
                    <EntryChip
                      boardIds={boardIds}
                      item={item}
                      key={`${item.kind}-${item.id}`}
                      onOpen={onOpen}
                    />
                  ))}
                  {entries.length > SHOWN && (
                    <Link
                      className="relative px-1 font-mono text-[10px] text-signal-ink uppercase tracking-[0.12em] hover:underline"
                      href={dayHref(cell)}
                    >
                      +{entries.length - SHOWN} más
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
