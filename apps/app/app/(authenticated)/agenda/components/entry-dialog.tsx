"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { ExternalLinkIcon, PhoneIcon } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteCalendarEvent, saveCalendarEvent } from "@/app/actions/calendar";
import { confirmCardSession, createCard } from "@/app/actions/cards";
import { ClientField } from "@/components/client-field";
import { useTimeZone } from "@/components/time-zone";
import { momentText } from "@/lib/booking-deposit";
import {
  type AgendaBoard,
  type AgendaItem,
  clockOf,
  type EntryKind,
  entryTimeText,
  longDay,
  minutesOf,
  timeText,
} from "@/lib/calendar";
import type { ClientMatch } from "@/lib/client-search";
import { addDays, dayKey, zonedTimeToIso } from "@/lib/dates";
import type { AgendaAccess, TeamMember } from "./types";
import { WhoPicker } from "./who-picker";

/** What the dialog opens on: an entry, or a new one at a day and time. */
export type Draft =
  | { readonly item: AgendaItem; readonly new?: undefined }
  | {
      readonly item?: undefined;
      readonly new: {
        readonly day: string;
        readonly kind?: EntryKind;
        readonly time?: string;
      };
    };

const KINDS: { id: EntryKind; label: string; hint: string }[] = [
  { id: "session", label: "Sesión", hint: "Crea la tarjeta en un tablero." },
  {
    id: "block",
    label: "Bloqueo",
    hint: "Vacaciones, día cerrado u «ocupado». No se reserva encima.",
  },
  {
    id: "event",
    label: "Evento",
    hint: "Algo que no es una sesión: una reunión, una entrega.",
  },
];

const STUDIO = "estudio";
const label =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

export const EntryDialog = ({
  access,
  boards,
  draft,
  minutes,
  onClose,
  person,
  team,
  userId,
}: {
  readonly access: AgendaAccess;
  readonly boards: readonly AgendaBoard[];
  readonly draft: Draft;
  /** How long sessions last by default (Ajustes → Agenda). */
  readonly minutes: number;
  readonly onClose: () => void;
  /** The person the agenda is filtered by. */
  readonly person: string | null;
  readonly team: readonly TeamMember[];
  readonly userId: string;
}) => {
  const item = draft.item;
  const editable =
    item &&
    item.kind !== "session" &&
    (access.manage || item.memberId === userId);

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open>
      <DialogContent className="sm:max-w-lg" data-entry-dialog>
        {item && !editable ? (
          <EntryDetails
            canConfirm={access.editCards}
            item={item}
            onClose={onClose}
            team={team}
          />
        ) : (
          <EntryForm
            access={access}
            boards={boards}
            draft={draft}
            minutes={minutes}
            onClose={onClose}
            person={person}
            team={team}
            userId={userId}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

// --- Read only (sessions, others' entries) --------------------------------------------

const entryState = (item: AgendaItem, timeZone: string) => {
  if (item.holdUntil) {
    return `Prereserva: espera el depósito hasta el ${momentText(item.holdUntil, timeZone)}`;
  }

  return item.pending ? "Propuesta por el cliente, por confirmar" : undefined;
};

const EntryDetails = ({
  canConfirm,
  item,
  onClose,
  team,
}: {
  readonly canConfirm: boolean;
  readonly item: AgendaItem;
  readonly onClose: () => void;
  readonly team: readonly TeamMember[];
}) => {
  const timeZone = useTimeZone();
  const who = team.find((member) => member.id === item.memberId)?.name;
  const rows = [
    [
      "Cuándo",
      `${longDay(dayKey(item.start, timeZone))} · ${entryTimeText(item, timeZone)}`,
    ],
    ["Estado", entryState(item, timeZone)],
    ["Cliente", item.clientName],
    [
      "Tablero",
      item.boardName && item.stageName
        ? `${item.boardName} · ${item.stageName}`
        : item.boardName,
    ],
    ["Sesión", item.typeName],
    [
      item.kind === "session" ? "La hace" : "Para",
      who ?? (item.kind === "session" ? "Sin asignar" : "Todo el estudio"),
    ],
    ["Notas", item.notes],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <>
      <DialogHeader>
        <span className={label}>
          {KINDS.find((kind) => kind.id === item.kind)?.label}
        </span>
        <DialogTitle>{item.title}</DialogTitle>
        <DialogDescription className="sr-only">
          Detalles de la cita
        </DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 text-sm">
        {rows.map(([term, value]) => (
          <div className="contents" key={term}>
            <dt className="font-mono text-[11px] text-muted-foreground uppercase tracking-[0.12em]">
              {term}
            </dt>
            <dd className="first-letter:uppercase">{value}</dd>
          </div>
        ))}
      </dl>
      <DialogFooter className="gap-2 sm:justify-between">
        {item.clientPhone ? (
          <Button asChild variant="ghost">
            <a href={`tel:${item.clientPhone}`}>
              <PhoneIcon />
              Llamar
            </a>
          </Button>
        ) : (
          <span />
        )}
        {item.pending && canConfirm ? (
          <ConfirmSession
            cardId={item.id}
            label={
              item.holdUntil ? "Confirmar sin depósito" : "Confirmar fecha"
            }
            onDone={onClose}
          />
        ) : null}
        {item.href ? (
          <Button asChild>
            <Link href={item.href}>
              <ExternalLinkIcon />
              Abrir la tarjeta
            </Link>
          </Button>
        ) : (
          <Button onClick={onClose} variant="outline">
            Cerrar
          </Button>
        )}
      </DialogFooter>
    </>
  );
};

const ConfirmSession = ({
  cardId,
  label: text,
  onDone,
}: {
  readonly cardId: number;
  readonly label: string;
  readonly onDone: () => void;
}) => {
  const { pending, run } = useSave(onDone);
  return (
    <Button
      disabled={pending}
      onClick={() => run(() => confirmCardSession(cardId), "Fecha confirmada")}
      variant="outline"
    >
      {text}
    </Button>
  );
};

// --- New or editable ------------------------------------------------------------------

const plusHour = (time: string) =>
  clockOf(Math.min(23 * 60 + 59, (minutesOf(time) ?? 600) + 60));

const chip = (active: boolean) =>
  cn(
    "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
    active
      ? "border-signal-ink/60 bg-signal/15 text-foreground"
      : "bg-secondary/80 text-muted-foreground hover:text-foreground"
  );

type Result = { ok: true } | { error: string };

/** Runs a save; on success shows `done` and closes the dialog. */
const useSave = (onClose: () => void) => {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<Result>, done: string) =>
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(done);
      onClose();
    });
  return { pending, run };
};

const initialKind = (draft: Draft, access: AgendaAccess): EntryKind => {
  if (draft.item) {
    return draft.item.kind;
  }
  if (draft.new.kind) {
    return draft.new.kind;
  }
  return access.createSessions ? "session" : "block";
};

const EntryForm = ({
  access,
  boards,
  draft,
  minutes,
  onClose,
  person,
  team,
  userId,
}: {
  readonly access: AgendaAccess;
  readonly boards: readonly AgendaBoard[];
  readonly draft: Draft;
  readonly minutes: number;
  readonly onClose: () => void;
  readonly person: string | null;
  readonly team: readonly TeamMember[];
  readonly userId: string;
}) => {
  const item = draft.item;
  const kinds = KINDS.filter(
    (kind) => kind.id !== "session" || access.createSessions
  );
  const [kind, setKind] = useState<EntryKind>(initialKind(draft, access));
  const noun = kind === "block" ? "bloqueo" : "evento";

  return (
    <div className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{item ? `Editar ${noun}` : "Nueva"}</DialogTitle>
        <DialogDescription>
          {KINDS.find((entry) => entry.id === kind)?.hint}
        </DialogDescription>
      </DialogHeader>

      {!item && kinds.length > 1 && (
        <div className="flex gap-1.5">
          {kinds.map((entry) => (
            <button
              aria-pressed={kind === entry.id}
              className={chip(kind === entry.id)}
              data-kind={entry.id}
              key={entry.id}
              onClick={() => setKind(entry.id)}
              type="button"
            >
              {entry.label}
            </button>
          ))}
        </div>
      )}

      {kind === "session" ? (
        <SessionForm
          access={access}
          boards={boards}
          day={draft.new?.day ?? ""}
          minutes={minutes}
          onClose={onClose}
          person={person}
          team={team}
          time={draft.new?.time ?? "10:00"}
          userId={userId}
        />
      ) : (
        <EventForm
          access={access}
          draft={draft}
          key={kind}
          kind={kind}
          onClose={onClose}
          team={team}
          userId={userId}
        />
      )}
    </div>
  );
};

/** A session = a new card on a board, with its date and time. */
const SessionForm = ({
  access,
  boards,
  day,
  minutes,
  onClose,
  person,
  team,
  time,
  userId,
}: {
  readonly access: AgendaAccess;
  readonly boards: readonly AgendaBoard[];
  readonly day: string;
  /** How long sessions last by default. */
  readonly minutes: number;
  readonly onClose: () => void;
  /** The person the agenda is filtered by. */
  readonly person: string | null;
  readonly team: readonly TeamMember[];
  readonly time: string;
  readonly userId: string;
}) => {
  const timeZone = useTimeZone();
  const [client, setClient] = useState({ name: "", phone: "", email: "" });
  const [existing, setExisting] = useState<ClientMatch | null>(null);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState({ day, time });
  const [boardId, setBoardId] = useState(boards[0]?.id ?? 0);
  const board = boards.find((entry) => entry.id === boardId);
  const [stageId, setStageId] = useState(board?.stages[0]?.id ?? 0);
  // Looking at one person's agenda: the session is most likely theirs.
  const [assignee, setAssignee] = useState(
    access.onlyAssigned ? userId : (person ?? "")
  );
  const { pending, run } = useSave(onClose);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run(
      () =>
        createCard({
          boardId,
          stageId,
          clientId: existing?.id ?? null,
          clientName: client.name,
          clientPhone: client.phone,
          clientEmail: client.email,
          title,
          sessionAt: zonedTimeToIso(`${when.day}T${when.time}`, timeZone),
          assignedTo: assignee || null,
        }),
      "Sesión creada"
    );
  };

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="agenda-client">Cliente</Label>
        <ClientField
          id="agenda-client"
          name={client.name}
          onChange={setExisting}
          onNameChange={(name) => setClient({ ...client, name })}
          placeholder="Busca un cliente o escribe uno nuevo"
          selected={existing}
        />
      </div>
      {existing ? null : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="agenda-phone">Teléfono</Label>
            <Input
              id="agenda-phone"
              inputMode="tel"
              onChange={(event) =>
                setClient({ ...client, phone: event.target.value })
              }
              value={client.phone}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="agenda-email">Correo</Label>
            <Input
              id="agenda-email"
              onChange={(event) =>
                setClient({ ...client, email: event.target.value })
              }
              type="email"
              value={client.email}
            />
          </div>
        </div>
      )}
      {access.onlyAssigned ? null : (
        <WhoPicker
          canAddPeople={access.team}
          minutes={minutes}
          onChange={setAssignee}
          team={team}
          userId={userId}
          value={assignee}
          when={when}
        />
      )}
      <div className="grid gap-2">
        <Label htmlFor="agenda-title">Título de la tarjeta</Label>
        <Input
          id="agenda-title"
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Si lo dejas vacío, el nombre del cliente"
          value={title}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="agenda-board">Tablero</Label>
          <Select
            onValueChange={(value) => {
              const next = boards.find((entry) => entry.id === Number(value));
              setBoardId(Number(value));
              setStageId(next?.stages[0]?.id ?? 0);
            }}
            value={String(boardId)}
          >
            <SelectTrigger className="w-full" id="agenda-board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {boards.map((entry) => (
                <SelectItem key={entry.id} value={String(entry.id)}>
                  {entry.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="agenda-stage">Etapa</Label>
          <Select
            onValueChange={(value) => setStageId(Number(value))}
            value={String(stageId)}
          >
            <SelectTrigger className="w-full" id="agenda-stage">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {board?.stages.map((stage) => (
                <SelectItem key={stage.id} value={String(stage.id)}>
                  {stage.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="agenda-day">Día</Label>
          <Input
            id="agenda-day"
            onChange={(event) => setWhen({ ...when, day: event.target.value })}
            required
            type="date"
            value={when.day}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="agenda-time">Hora</Label>
          <Input
            id="agenda-time"
            onChange={(event) => setWhen({ ...when, time: event.target.value })}
            required
            step={300}
            type="time"
            value={when.time}
          />
        </div>
      </div>
      <DialogFooter>
        <Button disabled={pending} type="submit">
          Crear sesión
        </Button>
      </DialogFooter>
    </form>
  );
};

/** Where a block or event starts and ends, as the form shows it. */
const eventStart = (draft: Draft, timeZone: string) => {
  const item = draft.item;
  if (!item) {
    const day = draft.new.day;
    const time = draft.new.time ?? "10:00";
    return {
      days: { from: day, to: day },
      times: { from: time, to: plusHour(time) },
    };
  }
  return {
    days: {
      from: dayKey(item.start, timeZone),
      to: dayKey(item.allDay ? item.end - 1 : item.end, timeZone),
    },
    times: {
      from: timeText(item.start, timeZone),
      to: timeText(item.end, timeZone),
    },
  };
};

const initialWho = (draft: Draft, access: AgendaAccess, userId: string) => {
  if (draft.item) {
    return draft.item.memberId ?? STUDIO;
  }
  return access.manage ? STUDIO : userId;
};

/** A block (closed, busy) or an event without a card. */
const EventForm = ({
  access,
  draft,
  kind,
  onClose,
  team,
  userId,
}: {
  readonly access: AgendaAccess;
  readonly draft: Draft;
  readonly kind: "block" | "event";
  readonly onClose: () => void;
  readonly team: readonly TeamMember[];
  readonly userId: string;
}) => {
  const timeZone = useTimeZone();
  const item = draft.item;
  const start = eventStart(draft, timeZone);
  const [title, setTitle] = useState(item?.title ?? "");
  const [allDay, setAllDay] = useState(
    item ? item.allDay : kind === "block" && !draft.new?.time
  );
  const [days, setDays] = useState(start.days);
  const [times, setTimes] = useState(start.times);
  const [who, setWho] = useState(initialWho(draft, access, userId));
  const [notes, setNotes] = useState(item?.notes ?? "");
  const { pending, run } = useSave(onClose);
  const noun = kind === "block" ? "Bloqueo" : "Evento";
  const people = access.manage
    ? team
    : team.filter((member) => member.id === userId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run(
      () =>
        saveCalendarEvent({
          id: item?.id,
          kind,
          title: title || (kind === "block" ? "Cerrado" : ""),
          allDay,
          startDay: days.from,
          endDay: allDay ? days.to : days.from,
          startTime: allDay ? undefined : times.from,
          endTime: allDay ? undefined : times.to,
          memberId: who === STUDIO ? null : who,
          notes,
        }),
      item ? "Cambios guardados" : `${noun} creado`
    );
  };

  const remove = () =>
    item && run(() => deleteCalendarEvent(item.id), `${noun} quitado`);

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="agenda-title">
          {kind === "block" ? "Motivo" : "Título"}
        </Label>
        <Input
          id="agenda-title"
          onChange={(event) => setTitle(event.target.value)}
          placeholder={kind === "block" ? "Cerrado" : "Reunión con…"}
          required={kind === "event"}
          value={title}
        />
      </div>
      <div className="flex items-center justify-between gap-3 border p-3">
        <Label className="cursor-pointer" htmlFor="agenda-all-day">
          Todo el día
        </Label>
        <Switch
          checked={allDay}
          id="agenda-all-day"
          onCheckedChange={setAllDay}
        />
      </div>
      {allDay ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="agenda-from-day">Desde</Label>
            <Input
              id="agenda-from-day"
              onChange={(event) => {
                const from = event.target.value;
                setDays({ from, to: days.to < from ? from : days.to });
              }}
              required
              type="date"
              value={days.from}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="agenda-to-day">Hasta (incluido)</Label>
            <Input
              id="agenda-to-day"
              max={addDays(days.from, 365)}
              min={days.from}
              onChange={(event) => setDays({ ...days, to: event.target.value })}
              required
              type="date"
              value={days.to}
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="agenda-day">Día</Label>
            <Input
              id="agenda-day"
              onChange={(event) =>
                setDays({ from: event.target.value, to: event.target.value })
              }
              required
              type="date"
              value={days.from}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="agenda-from">De</Label>
            <Input
              id="agenda-from"
              onChange={(event) => {
                const from = event.target.value;
                setTimes({
                  from,
                  to: times.to <= from ? plusHour(from) : times.to,
                });
              }}
              required
              step={300}
              type="time"
              value={times.from}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="agenda-to">A</Label>
            <Input
              id="agenda-to"
              onChange={(event) =>
                setTimes({ ...times, to: event.target.value })
              }
              required
              step={300}
              type="time"
              value={times.to}
            />
          </div>
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="agenda-who">Para</Label>
        <Select onValueChange={setWho} value={who}>
          <SelectTrigger className="w-full" id="agenda-who">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {access.manage && (
              <SelectItem value={STUDIO}>Todo el estudio</SelectItem>
            )}
            {people.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.id === userId ? `${member.name} (tú)` : member.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {kind === "block" && (
          <p className="text-muted-foreground text-xs">
            {who === STUDIO
              ? "Nadie puede reservar en ese tiempo."
              : "Solo marca ocupada a esa persona; el estudio sigue abierto."}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="agenda-notes">Notas</Label>
        <Textarea
          id="agenda-notes"
          maxLength={1000}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
          value={notes}
        />
      </div>
      <DialogFooter className="gap-2 sm:justify-between">
        {item ? (
          <Button
            disabled={pending}
            onClick={remove}
            type="button"
            variant="ghost"
          >
            Quitar
          </Button>
        ) : (
          <span />
        )}
        <Button disabled={pending} type="submit">
          {item ? "Guardar" : `Crear ${noun.toLowerCase()}`}
        </Button>
      </DialogFooter>
    </form>
  );
};
