"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import {
  CheckIcon,
  KanbanIcon,
  MailIcon,
  MegaphoneIcon,
  MessageCircleIcon,
  PencilIcon,
  PhoneIcon,
  StickyNoteIcon,
  Trash2Icon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  addClientActivity,
  deleteClientActivity,
  updateClientActivity,
} from "@/app/actions/crm";
import { useTimeZone } from "@/components/time-zone";
import { describeCardEvent } from "@/lib/card-history";
import { ACTIVITY_KINDS, type ActivityKind, activityLabel } from "@/lib/crm";
import type { TimelineEntry } from "@/lib/crm-data";
import { formatInZone } from "@/lib/dates";

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const WHEN: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

const KIND_ICONS: Record<ActivityKind, typeof StickyNoteIcon> = {
  note: StickyNoteIcon,
  call: PhoneIcon,
  whatsapp: MessageCircleIcon,
  email: MailIcon,
  meeting: UsersIcon,
};

const KindPicker = ({
  onChange,
  value,
}: {
  readonly onChange: (kind: ActivityKind) => void;
  readonly value: ActivityKind;
}) => (
  <div className="flex flex-wrap gap-1.5">
    {ACTIVITY_KINDS.map((kind) => {
      const Icon = KIND_ICONS[kind.id];
      return (
        <button
          aria-pressed={value === kind.id}
          className={cn(
            "inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors",
            value === kind.id
              ? "border-signal-ink/60 bg-signal/15 text-foreground"
              : "bg-secondary/80 text-muted-foreground hover:text-foreground"
          )}
          key={kind.id}
          onClick={() => onChange(kind.id)}
          type="button"
        >
          <Icon className="size-3" />
          {kind.label}
        </button>
      );
    })}
  </div>
);

const PLACEHOLDERS: Record<ActivityKind, string> = {
  note: "Lo que conviene recordar de este cliente…",
  call: "De qué hablasteis en la llamada…",
  whatsapp: "Resumen de la conversación por WhatsApp…",
  email: "Qué le escribiste o qué te respondió…",
  meeting: "Qué se acordó en la reunión…",
};

const Composer = ({ clientId }: { readonly clientId: number }) => {
  const [kind, setKind] = useState<ActivityKind>("note");
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    startTransition(async () => {
      const result = await addClientActivity(clientId, { kind, body });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      setBody("");
      toast.success(`${activityLabel(kind)} apuntada`);
    });
  };

  return (
    <form className="grid gap-2 border bg-card p-3" onSubmit={submit}>
      <KindPicker onChange={setKind} value={kind} />
      <Textarea
        aria-label="Qué pasó"
        className="min-h-20"
        maxLength={4000}
        onChange={(event) => setBody(event.target.value)}
        placeholder={PLACEHOLDERS[kind]}
        value={body}
      />
      <Button
        className="justify-self-end"
        disabled={pending || !body.trim()}
        size="sm"
        type="submit"
      >
        {pending ? "Guardando..." : "Apuntar"}
      </Button>
    </form>
  );
};

type ActivityEntry = Extract<TimelineEntry, { type: "activity" }>;

const ActivityItem = ({
  canEdit,
  clientId,
  entry,
}: {
  readonly canEdit: boolean;
  readonly clientId: number;
  readonly entry: ActivityEntry;
}) => {
  const timeZone = useTimeZone();
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState(entry.kind as ActivityKind);
  const [body, setBody] = useState(entry.body);
  const [pending, startTransition] = useTransition();

  const save = () => {
    startTransition(async () => {
      const result = await updateClientActivity(clientId, entry.id, {
        kind,
        body,
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      setEditing(false);
      toast.success("Guardado");
    });
  };

  const remove = () => {
    startTransition(async () => {
      const result = await deleteClientActivity(clientId, entry.id);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Borrado");
    });
  };

  return (
    <div className="grid gap-1.5">
      <span className="flex flex-wrap items-center gap-x-2 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
        <span className="font-bold text-signal-ink">
          {activityLabel(entry.kind)}
        </span>
        <span>{entry.authorName ?? "Alguien"}</span>
        <span>{formatInZone(entry.at, timeZone, WHEN)}</span>
        {canEdit && !editing && (
          <span className="ml-auto flex gap-1">
            <button
              aria-label="Editar"
              className="p-1 hover:text-foreground"
              onClick={() => setEditing(true)}
              type="button"
            >
              <PencilIcon className="size-3.5" />
            </button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  aria-label="Borrar"
                  className="p-1 hover:text-foreground"
                  disabled={pending}
                  type="button"
                >
                  <Trash2Icon className="size-3.5" />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Borrar esta entrada?</AlertDialogTitle>
                  <AlertDialogDescription>
                    No se puede deshacer.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={remove}>Borrar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </span>
        )}
      </span>
      {editing ? (
        <div className="grid gap-2">
          <KindPicker onChange={setKind} value={kind} />
          <Textarea
            aria-label="Texto"
            className="min-h-20"
            maxLength={4000}
            onChange={(event) => setBody(event.target.value)}
            value={body}
          />
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => {
                setEditing(false);
                setKind(entry.kind as ActivityKind);
                setBody(entry.body);
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancelar
            </Button>
            <Button
              disabled={pending || !body.trim()}
              onClick={save}
              size="sm"
              type="button"
            >
              Guardar
            </Button>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-line text-sm">{entry.body}</p>
      )}
    </div>
  );
};

const iconOf = (entry: TimelineEntry) => {
  switch (entry.type) {
    case "activity":
      return KIND_ICONS[entry.kind as ActivityKind] ?? StickyNoteIcon;
    case "card":
      return entry.event.kind === "email_sent" ||
        entry.event.kind === "email_failed"
        ? MailIcon
        : KanbanIcon;
    case "task":
      return CheckIcon;
    case "campaign":
      return MegaphoneIcon;
    default:
      return UserPlusIcon;
  }
};

const SystemItem = ({ entry }: { readonly entry: TimelineEntry }) => {
  const timeZone = useTimeZone();
  const when = formatInZone(entry.at, timeZone, WHEN);

  if (entry.type === "card") {
    return (
      <div className="grid gap-0.5">
        <span className="text-sm">{describeCardEvent(entry.event)}</span>
        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
          <Link
            className="text-signal-ink hover:underline"
            href={`/tableros/${entry.card.boardId}?tarjeta=${entry.card.id}`}
          >
            {entry.card.title}
          </Link>{" "}
          · {when}
        </span>
      </div>
    );
  }

  if (entry.type === "task") {
    return (
      <div className="grid gap-0.5">
        <span className="text-sm">
          Seguimiento hecho: <span className="font-medium">{entry.title}</span>
        </span>
        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
          {entry.by ?? "Alguien"} · {when}
        </span>
      </div>
    );
  }

  if (entry.type === "campaign") {
    return (
      <div className="grid gap-0.5">
        <span className="text-sm">
          Recibió la campaña{" "}
          <span className="font-medium">«{entry.subject ?? "sin asunto"}»</span>
        </span>
        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
          {when}
        </span>
      </div>
    );
  }

  return (
    <div className="grid gap-0.5">
      <span className="text-sm">Se creó el cliente</span>
      <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
        {when}
      </span>
    </div>
  );
};

const entryKey = (entry: TimelineEntry) => {
  switch (entry.type) {
    case "activity":
      return `a${entry.id}`;
    case "card":
      return `c${entry.event.id}`;
    case "task":
      return `t${entry.id}`;
    case "campaign":
      return `e${entry.id}`;
    default:
      return "created";
  }
};

interface TimelineProperties {
  readonly canManage: boolean;
  readonly clientId: number;
  readonly entries: readonly TimelineEntry[];
  readonly userId: string;
}

export const Timeline = ({
  canManage,
  clientId,
  entries,
  userId,
}: TimelineProperties) => (
  <section className="grid gap-3">
    <span className={sectionLabel}>Historial</span>
    <Composer clientId={clientId} />
    <ol className="grid gap-4">
      {entries.map((entry) => {
        const Icon = iconOf(entry);
        const key = entryKey(entry);

        return (
          <li className="flex gap-3" key={key}>
            <span
              className={cn(
                "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border",
                entry.type === "activity"
                  ? "border-signal-ink/40 bg-signal/15 text-signal-ink"
                  : "bg-secondary text-muted-foreground"
              )}
            >
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              {entry.type === "activity" ? (
                <ActivityItem
                  canEdit={canManage || entry.authorId === userId}
                  clientId={clientId}
                  entry={entry}
                />
              ) : (
                <SystemItem entry={entry} />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  </section>
);
