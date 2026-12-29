"use client";

import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { type MouseEvent, useEffect, useState } from "react";
import { useTimeZone } from "@/components/time-zone";
import {
  type AgendaItem,
  clockOf,
  dayHeader,
  daysBetween,
  entriesOnDay,
  layoutDay,
  longDay,
  minutesOf,
  timeText,
  viewRange,
  type WeekHours,
} from "@/lib/calendar";
import { dayKey, dayStart, weekdayOf } from "@/lib/dates";
import {
  EntryChip,
  entryClass,
  entryStyle,
  firstWord,
  HATCH,
} from "./entry-chip";

/** One hour on the grid: the 48 px of the studio backdrop's own grid. */
const HOUR = 48;
const SNAP = 30;

interface TimeGridProperties {
  readonly boardIds: readonly number[];
  readonly dayHref: (day: string) => string;
  /** Day view: just this day. */
  readonly days?: readonly string[];
  readonly grid: { readonly from: number; readonly to: number };
  readonly hours: WeekHours;
  readonly items: readonly AgendaItem[];
  readonly onCreate: (start: { day: string; time?: string }) => void;
  readonly onOpen: (item: AgendaItem) => void;
  readonly today: string;
  /** Week view: the week of this day. */
  readonly week?: string;
}

/** Week and day views: hours down, days across. */
export const TimeGrid = ({
  boardIds,
  dayHref,
  days: only,
  grid,
  hours,
  items,
  onCreate,
  onOpen,
  today,
  week,
}: TimeGridProperties) => {
  const timeZone = useTimeZone();
  const weekRange = viewRange("semana", week ?? today);
  const days = only ? [...only] : daysBetween(weekRange.from, weekRange.to);
  const height = ((grid.to - grid.from) / 60) * HOUR;
  const hourMarks: number[] = [];
  for (let minute = grid.from; minute < grid.to; minute += 60) {
    hourMarks.push(minute);
  }

  // The line of «now»: only after mounting, so server and browser agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const allDay = days.map((day) =>
    entriesOnDay(items, day, timeZone).filter((item) => item.allDay)
  );
  const hasAllDay = allDay.some((list) => list.length > 0);
  const columns = `3.5rem repeat(${days.length}, minmax(0, 1fr))`;

  const pick = (day: string) => (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const minute =
      grid.from +
      Math.floor(((event.clientY - box.top) / HOUR) * (60 / SNAP)) * SNAP;
    onCreate({ day, time: clockOf(Math.min(minute, 1440 - SNAP)) });
  };

  return (
    <div
      className="overflow-x-auto border bg-card"
      data-agenda-grid={days.length === 1 ? "dia" : "semana"}
    >
      <div className={cn(days.length > 1 && "min-w-[44rem]")}>
        <div
          className="grid border-b bg-secondary/60"
          style={{ gridTemplateColumns: columns }}
        >
          <span />
          {days.map((day) => {
            const header = dayHeader(day);
            return (
              <Link
                className={cn(
                  "flex items-baseline justify-center gap-1.5 border-l py-2 font-mono transition-colors hover:bg-signal/10",
                  day === today && "shadow-[inset_0_-2px_0_var(--signal-ink)]"
                )}
                data-day={day}
                href={dayHref(day)}
                key={day}
              >
                <span className="text-[10px] text-muted-foreground uppercase tracking-[0.16em]">
                  {header.weekday}
                </span>
                <span
                  className={cn(
                    "font-black text-lg tabular-nums",
                    day === today && "text-signal-ink"
                  )}
                >
                  {header.number}
                </span>
              </Link>
            );
          })}
        </div>

        {hasAllDay && (
          <div
            className="grid border-b"
            style={{ gridTemplateColumns: columns }}
          >
            <span className="self-center px-1 font-mono text-[9px] text-muted-foreground uppercase tracking-[0.12em]">
              Día
            </span>
            {days.map((day, index) => (
              <div className="grid min-h-7 gap-0.5 border-l p-0.5" key={day}>
                {allDay[index]?.map((item) => (
                  <EntryChip
                    boardIds={boardIds}
                    item={item}
                    key={`${item.kind}-${item.id}`}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="grid" style={{ gridTemplateColumns: columns }}>
          <div className="relative" style={{ height }}>
            {hourMarks.map((minute) => (
              <span
                className="absolute right-1.5 -translate-y-1/2 font-mono text-[10px] text-muted-foreground tabular-nums"
                key={minute}
                style={{ top: ((minute - grid.from) / 60) * HOUR }}
              >
                {minute === grid.from ? "" : clockOf(minute)}
              </span>
            ))}
          </div>

          {days.map((day, index) => (
            <DayColumn
              blocked={Boolean(
                allDay[index]?.some(
                  (item) => item.kind === "block" && item.memberId === null
                )
              )}
              boardIds={boardIds}
              day={day}
              grid={grid}
              height={height}
              hourMarks={hourMarks}
              hours={hours}
              items={items}
              key={day}
              now={now !== null && dayKey(now, timeZone) === day ? now : null}
              onOpen={onOpen}
              onPick={pick(day)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const DayColumn = ({
  blocked,
  boardIds,
  day,
  grid,
  height,
  hourMarks,
  hours,
  items,
  now,
  onOpen,
  onPick,
}: {
  /** A whole-day block for the studio: the day is closed. */
  readonly blocked: boolean;
  readonly boardIds: readonly number[];
  readonly day: string;
  readonly grid: { readonly from: number; readonly to: number };
  readonly height: number;
  readonly hourMarks: readonly number[];
  readonly hours: WeekHours;
  readonly items: readonly AgendaItem[];
  readonly now: number | null;
  readonly onOpen: (item: AgendaItem) => void;
  readonly onPick: (event: MouseEvent<HTMLButtonElement>) => void;
}) => {
  const timeZone = useTimeZone();
  const placed = layoutDay(items, day, timeZone, grid.from, grid.to);
  const px = (minutes: number) => (minutes / 60) * HOUR;

  // Closed time (outside the studio hours) is hatched lightly.
  const open = (hours[weekdayOf(day)] ?? []).map((range) => ({
    from: Math.max(grid.from, minutesOf(range.from) ?? 0),
    to: Math.min(grid.to, minutesOf(range.to) ?? 0),
  }));
  const closed: { from: number; to: number }[] = [];
  let cursor = blocked ? grid.to : grid.from;
  if (blocked) {
    closed.push({ from: grid.from, to: grid.to });
  }
  for (const range of open) {
    if (range.from > cursor) {
      closed.push({ from: cursor, to: range.from });
    }
    cursor = Math.max(cursor, range.to);
  }
  if (cursor < grid.to) {
    closed.push({ from: cursor, to: grid.to });
  }

  const nowMinute =
    now === null ? null : (now - dayStart(day, timeZone)) / 60_000;

  return (
    <div className="relative border-l" data-day-column={day} style={{ height }}>
      <button
        aria-label={`Añadir el ${longDay(day)}`}
        className="absolute inset-0 cursor-copy outline-none focus-visible:bg-signal/10"
        data-add-day={day}
        onClick={onPick}
        type="button"
      />
      {closed.map((range) => (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 opacity-60"
          key={range.from}
          style={{
            top: px(range.from - grid.from),
            height: px(range.to - range.from),
            backgroundImage: HATCH,
          }}
        />
      ))}
      {hourMarks.map((minute) => (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-border/70 border-t"
          key={minute}
          style={{ top: px(minute - grid.from) }}
        />
      ))}

      {placed.map(({ entry: item, column, columns, top, height: size }) => {
        return (
          <button
            className={cn(
              entryClass(item),
              "absolute grid content-start gap-0.5 overflow-hidden px-1.5 py-1 text-[11px] leading-tight"
            )}
            data-entry={item.kind}
            data-entry-id={item.id}
            key={`${item.kind}-${item.id}`}
            onClick={(event) => {
              event.stopPropagation();
              onOpen(item);
            }}
            style={{
              ...entryStyle(item, boardIds),
              ...(item.kind === "block" ? { backgroundImage: HATCH } : {}),
              top: px(top),
              height: Math.max(px(size) - 2, 18),
              left: `calc(${(column / columns) * 100}% + 2px)`,
              width: `calc(${100 / columns}% - 4px)`,
            }}
            type="button"
          >
            <span className="truncate font-medium">{item.title}</span>
            {size >= 40 && (
              <span className="truncate font-mono text-[10px] tabular-nums opacity-80">
                {timeText(item.start, timeZone)}
                {item.clientName && item.clientName !== item.title
                  ? ` · ${item.clientName}`
                  : ""}
              </span>
            )}
            {size >= 40 && item.memberName ? (
              <span className="truncate text-[10px] opacity-80" data-entry-who>
                {firstWord(item.memberName)}
              </span>
            ) : null}
          </button>
        );
      })}

      {nowMinute !== null && nowMinute >= grid.from && nowMinute <= grid.to && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-10 h-px bg-signal-ink shadow-[0_0_6px_var(--signal)]"
          data-now
          style={{ top: px(nowMinute - grid.from) }}
        >
          <span className="absolute -top-[3px] -left-[3px] size-[7px] rounded-full bg-signal-ink" />
        </div>
      )}
    </div>
  );
};
