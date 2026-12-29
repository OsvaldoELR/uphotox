"use client";

import { cn } from "@repo/design-system/lib/utils";
import type { CSSProperties } from "react";
import { useTimeZone } from "@/components/time-zone";
import {
  type AgendaItem,
  boardColor,
  entryTimeText,
  timeText,
} from "@/lib/calendar";

/** Diagonal hatch of blocked time (closed hours share it, lighter). */
export const HATCH =
  "repeating-linear-gradient(135deg, color-mix(in oklab, var(--foreground) 9%, transparent) 0 5px, transparent 5px 11px)";

const NAME_SPLIT = /\s+/;

/** «Ana» for «Ana María Pérez»: enough in the small boxes. */
export const firstWord = (name: string) => name.trim().split(NAME_SPLIT)[0];

export const entryStyle = (
  item: AgendaItem,
  boardIds: readonly number[]
): CSSProperties =>
  item.kind === "session" && item.boardId !== null
    ? ({ "--entry": boardColor(boardIds, item.boardId) } as CSSProperties)
    : {};

/** Colours of an entry by what it is. */
export const entryClass = (item: AgendaItem) =>
  cn(
    "border text-left text-foreground outline-none transition-[box-shadow] hover:shadow-[0_0_0_1px_var(--signal-ink)] focus-visible:ring-2 focus-visible:ring-ring",
    item.kind === "session" &&
      "border-[color-mix(in_oklab,var(--entry)_55%,transparent)] border-l-[3px] border-l-[var(--entry)] bg-[color-mix(in_oklab,var(--entry)_16%,var(--popover))]",
    item.kind === "session" && item.pending && "border-dashed opacity-80",
    item.kind === "block" && "border-border bg-secondary text-muted-foreground",
    item.kind === "event" &&
      "border-flare/60 border-dashed bg-[color-mix(in_oklab,var(--flare)_9%,var(--popover))]"
  );

/** One line: «10:00 Mateo · Smash Cake» (month cells, whole-day rows). */
export const EntryChip = ({
  boardIds,
  item,
  onOpen,
  showTime = true,
}: {
  readonly boardIds: readonly number[];
  readonly item: AgendaItem;
  readonly onOpen: (item: AgendaItem) => void;
  readonly showTime?: boolean;
}) => {
  const timeZone = useTimeZone();

  return (
    <button
      className={cn(
        entryClass(item),
        "relative flex w-full min-w-0 items-center gap-1.5 px-1.5 py-0.5 text-[11px] leading-tight"
      )}
      data-entry={item.kind}
      data-entry-id={item.id}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(item);
      }}
      style={{
        ...entryStyle(item, boardIds),
        ...(item.kind === "block" ? { backgroundImage: HATCH } : {}),
      }}
      title={[item.title, entryTimeText(item, timeZone), item.memberName]
        .filter(Boolean)
        .join(" · ")}
      type="button"
    >
      {showTime && !item.allDay && (
        <span className="shrink-0 font-mono text-[10px] tabular-nums opacity-80">
          {timeText(item.start, timeZone)}
        </span>
      )}
      <span className="truncate font-medium">{item.title}</span>
      {item.memberName ? (
        <span
          className="ml-auto max-w-[45%] shrink-0 truncate opacity-75"
          data-entry-who
        >
          {firstWord(item.memberName)}
        </span>
      ) : null}
    </button>
  );
};
