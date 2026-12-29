"use client";

import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { cn } from "@repo/design-system/lib/utils";
import {
  CalendarSyncIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImportIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useTimeZone } from "@/components/time-zone";
import {
  type AgendaBoard,
  type AgendaItem,
  type AgendaSessionType,
  CALENDAR_VIEWS,
  type CalendarView,
  forMember,
  gridHours,
  rangeLabel,
  type SlotRules,
  shiftDay,
} from "@/lib/calendar";
import { dayKey, zonedParts } from "@/lib/dates";
import { AgendaList } from "./agenda-list";
import { CalendarLinkDialog } from "./calendar-link";
import { type Draft, EntryDialog } from "./entry-dialog";
import { ImportDialog } from "./import-dialog";
import { MonthGrid } from "./month-grid";
import { SlotFinder } from "./slot-finder";
import { TimeGrid } from "./time-grid";
import type { AgendaAccess, TeamMember } from "./types";

interface AgendaViewProperties {
  readonly access: AgendaAccess;
  readonly boards: readonly AgendaBoard[];
  readonly day: string;
  readonly items: readonly AgendaItem[];
  readonly person: string | null;
  readonly rules: SlotRules;
  readonly sessionMinutes: number;
  readonly sessionTypes: readonly AgendaSessionType[];
  readonly team: readonly TeamMember[];
  readonly today: string;
  readonly userId: string;
  readonly view: CalendarView;
}

const chip =
  "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors";

export const AgendaView = ({
  access,
  boards,
  day,
  items,
  person,
  rules,
  sessionMinutes,
  sessionTypes,
  team,
  today,
  userId,
  view,
}: AgendaViewProperties) => {
  const timeZone = useTimeZone();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [finding, setFinding] = useState(false);
  const [linking, setLinking] = useState(false);
  const [importing, setImporting] = useState(false);

  const href = (next: {
    dia?: string;
    persona?: string | null;
    vista?: CalendarView;
  }) => {
    const params = new URLSearchParams();
    params.set("vista", next.vista ?? view);
    params.set("dia", next.dia ?? day);
    const who = next.persona === undefined ? person : next.persona;
    if (who) {
      params.set("persona", who);
    }
    return `/agenda?${params.toString()}`;
  };

  // Whose each entry is shows on it when there is more than one person.
  const shown = useMemo(() => {
    const names = new Map(
      team.length > 1 ? team.map((member) => [member.id, member.name]) : []
    );
    return forMember(items, person).map((item) => ({
      ...item,
      memberName: item.memberId ? names.get(item.memberId) : undefined,
    }));
  }, [items, person, team]);
  const sessions = shown.filter((item) => item.kind === "session").length;
  const boardIds = boards.map((board) => board.id);

  // Hours shown: the studio's, widened for anything outside them.
  const grid = useMemo(() => {
    const timed = shown
      .filter((item) => !item.allDay)
      .map((item) => {
        const start = zonedParts(item.start, timeZone);
        const end = zonedParts(item.end, timeZone);
        const sameDay =
          dayKey(item.start, timeZone) === dayKey(item.end, timeZone);
        return {
          from: start.hour * 60 + start.minute,
          to: sameDay ? end.hour * 60 + end.minute : 1440,
        };
      });
    return gridHours(rules.hours, timed);
  }, [shown, rules.hours, timeZone]);

  const open = (item: AgendaItem) => setDraft({ item });
  const create = (start: Draft["new"] & object) => setDraft({ new: start });

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-4 pb-12 md:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">
            Agenda · {String(sessions).padStart(2, "0")}{" "}
            {sessions === 1 ? "sesión" : "sesiones"}
          </HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Las sesiones de tus tableros con fecha, los días bloqueados y los
            eventos del equipo. Pulsa una hora libre para añadir algo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            data-tour="agenda-google"
            onClick={() => setLinking(true)}
            variant="ghost"
          >
            <CalendarSyncIcon />
            Google Calendar
          </Button>
          {access.manage && (
            <Button
              data-tour="agenda-import"
              onClick={() => setImporting(true)}
              variant="ghost"
            >
              <ImportIcon />
              Importar
            </Button>
          )}
          {access.createSessions && !access.onlyAssigned && (
            <Button
              data-tour="agenda-find"
              onClick={() => setFinding(true)}
              variant="outline"
            >
              <SearchIcon />
              Buscar hueco
            </Button>
          )}
          <Button
            data-tour="agenda-new"
            onClick={() => create({ day: day < today ? today : day })}
          >
            <PlusIcon />
            Nueva
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" data-tour="agenda-nav">
          <Button asChild size="sm" variant="outline">
            <Link href={href({ dia: today })}>Hoy</Link>
          </Button>
          <Button asChild size="icon" variant="ghost">
            <Link
              aria-label="Anterior"
              href={href({ dia: shiftDay(view, day, -1) })}
            >
              <ChevronLeftIcon />
            </Link>
          </Button>
          <Button asChild size="icon" variant="ghost">
            <Link
              aria-label="Siguiente"
              href={href({ dia: shiftDay(view, day, 1) })}
            >
              <ChevronRightIcon />
            </Link>
          </Button>
          <h2
            className="ml-1 font-bold font-mono text-sm uppercase tracking-[0.12em] first-letter:uppercase"
            data-agenda-range
          >
            {rangeLabel(view, day)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Vista"
            className="flex gap-1.5"
            data-tour="agenda-views"
          >
            {CALENDAR_VIEWS.map((option) => (
              <Link
                aria-current={view === option.id ? "page" : undefined}
                className={cn(
                  chip,
                  view === option.id
                    ? "border-signal-ink/60 bg-signal/15 text-foreground"
                    : "bg-secondary/80 text-muted-foreground hover:text-foreground"
                )}
                data-view={option.id}
                href={href({ vista: option.id })}
                key={option.id}
              >
                {option.label}
              </Link>
            ))}
          </nav>
          {team.length > 1 && !access.onlyAssigned && (
            <PersonFilter href={href} person={person} team={team} />
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-col" data-tour="agenda-calendar">
        {view === "mes" && (
          <MonthGrid
            boardIds={boardIds}
            day={day}
            dayHref={(next) => href({ dia: next, vista: "dia" })}
            items={shown}
            onCreate={create}
            onOpen={open}
            today={today}
          />
        )}
        {(view === "semana" || view === "dia") && (
          <TimeGrid
            boardIds={boardIds}
            dayHref={(next) => href({ dia: next, vista: "dia" })}
            days={view === "dia" ? [day] : undefined}
            grid={grid}
            hours={rules.hours}
            items={shown}
            onCreate={create}
            onOpen={open}
            today={today}
            week={view === "semana" ? day : undefined}
          />
        )}
        {view === "lista" && (
          <AgendaList
            boardIds={boardIds}
            day={day}
            items={shown}
            onOpen={open}
            team={team}
            today={today}
          />
        )}
      </div>

      {draft && (
        <EntryDialog
          access={access}
          boards={boards}
          draft={draft}
          minutes={sessionMinutes}
          onClose={() => setDraft(null)}
          person={person}
          team={team}
          userId={userId}
        />
      )}
      {finding && (
        <SlotFinder
          onClose={() => setFinding(false)}
          onPick={(start) => {
            setFinding(false);
            create({ ...start, kind: "session" });
          }}
          sessionMinutes={sessionMinutes}
          sessionTypes={sessionTypes}
          settings={access.settings}
          today={today}
        />
      )}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
      {linking && (
        <CalendarLinkDialog
          canSeeAll={!access.onlyAssigned}
          onClose={() => setLinking(false)}
        />
      )}
    </div>
  );
};

const PersonFilter = ({
  href,
  person,
  team,
}: {
  readonly href: (next: { persona?: string | null }) => string;
  readonly person: string | null;
  readonly team: readonly TeamMember[];
}) => {
  const router = useRouter();

  return (
    <Select
      onValueChange={(value) =>
        router.push(href({ persona: value === "todos" ? null : value }))
      }
      value={person ?? "todos"}
    >
      <SelectTrigger
        aria-label="Persona"
        className="h-8 w-44"
        id="agenda-person"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="todos">Todo el equipo</SelectItem>
        {team.map((member) => (
          <SelectItem key={member.id} value={member.id}>
            {member.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
