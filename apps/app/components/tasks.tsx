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
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@repo/design-system/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { ChevronsUpDownIcon, PencilIcon } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createTask,
  deleteTask,
  setTaskDone,
  type TaskInput,
  updateTask,
} from "@/app/actions/tasks";
import { useTimeZone } from "@/components/time-zone";
import { type TaskBucket, taskBucket } from "@/lib/crm";
import { dayKey, formatInZone, isDayOnly, zonedParts } from "@/lib/dates";
import { formatShortDate } from "@/lib/session-date";

// Follow-ups («Seguimientos»), shared by /seguimientos and the client page.
// Plain data in, server actions out; RLS decides what each member may do.

export interface TaskView {
  readonly assignedTo: string | null;
  readonly card: {
    readonly boardId: number;
    readonly id: number;
    readonly title: string;
  } | null;
  readonly client: { readonly id: number; readonly name: string } | null;
  readonly doneAt: string | null;
  readonly dueAt: string | null;
  readonly id: number;
  readonly notes: string | null;
  readonly title: string;
}

export interface TaskOption {
  readonly id: number;
  readonly name: string;
}

export interface TaskCardOption {
  readonly id: number;
  readonly title: string;
}

export interface TaskContext {
  /** Cards the task may be about (the client page offers the client's). */
  readonly cards?: readonly TaskCardOption[];
  /** Clients to choose from; omitted when the client is fixed. */
  readonly clients?: readonly TaskOption[];
  /** The client the page is about: new tasks are for them. */
  readonly fixedClient?: TaskOption;
  /** Instant «today» is computed from, the same on server and browser. */
  readonly now: string;
  readonly team: readonly { readonly id: string; readonly name: string }[];
  readonly userId: string;
}

const NONE = "none";
const TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
};

const pad = (value: number) => String(value).padStart(2, "0");

/** «Hoy», «Hoy · 10:30», «12 dic», «12 dic · 16:00». */
const dueText = (
  dueAt: string,
  bucket: TaskBucket,
  timeZone: string,
  now: string
) => {
  const day =
    bucket === "today"
      ? "Hoy"
      : formatShortDate(dueAt, timeZone, new Date(now));
  return isDayOnly(dueAt, timeZone)
    ? day
    : `${day} · ${formatInZone(dueAt, timeZone, TIME_FORMAT)}`;
};

// --- Task row ----------------------------------------------------------------

interface TaskRowProperties {
  readonly context: TaskContext;
  /** Hide the client link (the client page). */
  readonly hideClient?: boolean;
  readonly onEdit: (task: TaskView) => void;
  readonly task: TaskView;
}

export const TaskRow = ({
  context,
  hideClient = false,
  onEdit,
  task,
}: TaskRowProperties) => {
  const timeZone = useTimeZone();
  const [pending, startTransition] = useTransition();
  const bucket = taskBucket(task, Date.parse(context.now), timeZone);
  const assignee =
    task.assignedTo === context.userId
      ? null
      : (context.team.find((member) => member.id === task.assignedTo)?.name ??
        (task.assignedTo ? "Otro miembro" : "Sin asignar"));

  const toggle = (done: boolean) => {
    startTransition(async () => {
      const result = await setTaskDone(task.id, done);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(done ? "Hecho" : "Seguimiento reabierto");
    });
  };

  return (
    <li
      className={cn(
        "flex items-start gap-3 px-4 py-3",
        task.doneAt && "opacity-60"
      )}
    >
      <Checkbox
        aria-label={task.doneAt ? "Marcar sin hacer" : "Marcar como hecho"}
        checked={Boolean(task.doneAt)}
        className="mt-0.5"
        disabled={pending}
        onCheckedChange={(checked) => toggle(checked === true)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className={cn(
            "font-medium text-sm",
            task.doneAt && "line-through decoration-muted-foreground"
          )}
        >
          {task.title}
        </span>
        {task.notes && (
          <span className="line-clamp-2 whitespace-pre-line text-muted-foreground text-xs">
            {task.notes}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em]">
          {task.dueAt && (
            <span
              className={cn(
                "font-bold",
                bucket === "overdue" && "text-destructive",
                bucket === "today" && "text-signal-ink"
              )}
            >
              {dueText(task.dueAt, bucket, timeZone, context.now)}
            </span>
          )}
          {!hideClient && task.client && (
            <Link
              className="text-signal-ink hover:underline"
              href={`/clientes/${task.client.id}`}
            >
              {task.client.name}
            </Link>
          )}
          {task.card && (
            <Link
              className="text-muted-foreground hover:text-foreground hover:underline"
              href={`/tableros/${task.card.boardId}?tarjeta=${task.card.id}`}
            >
              {task.card.title}
            </Link>
          )}
          {assignee && (
            <span className="text-muted-foreground">→ {assignee}</span>
          )}
        </span>
      </div>
      <Button
        aria-label={`Editar «${task.title}»`}
        onClick={() => onEdit(task)}
        size="icon"
        variant="ghost"
      >
        <PencilIcon />
      </Button>
    </li>
  );
};

// --- Client picker -------------------------------------------------------------

const ClientPicker = ({
  clients,
  onChange,
  value,
}: {
  readonly clients: readonly TaskOption[];
  readonly onChange: (id: number | null) => void;
  readonly value: number | null;
}) => {
  const [open, setOpen] = useState(false);
  const selected = clients.find((client) => client.id === value);

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          className="flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-field px-3 text-left text-sm"
          id="task-client"
          type="button"
        >
          <span
            className={cn("truncate", !selected && "text-muted-foreground")}
          >
            {selected?.name ?? "Ninguno"}
          </span>
          <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) p-0"
      >
        <Command>
          <CommandInput placeholder="Buscar cliente…" />
          <CommandList>
            <CommandEmpty>Nadie con ese nombre.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                onSelect={() => {
                  onChange(null);
                  setOpen(false);
                }}
                value="__ninguno__"
              >
                Ninguno
              </CommandItem>
              {clients.map((client) => (
                <CommandItem
                  key={client.id}
                  onSelect={() => {
                    onChange(client.id);
                    setOpen(false);
                  }}
                  value={`${client.name} ${client.id}`}
                >
                  {client.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// --- Task form -------------------------------------------------------------------

export interface TaskDraft {
  readonly clientId?: number | null;
  readonly notes?: string;
  readonly title?: string;
}

const TaskForm = ({
  context,
  draft,
  onDone,
  task,
}: {
  readonly context: TaskContext;
  readonly draft?: TaskDraft;
  readonly onDone: () => void;
  readonly task: TaskView | null;
}) => {
  const timeZone = useTimeZone();
  const [pending, startTransition] = useTransition();
  const [clientId, setClientId] = useState<number | null>(
    task?.client?.id ?? draft?.clientId ?? context.fixedClient?.id ?? null
  );
  const [assignedTo, setAssignedTo] = useState(
    task ? (task.assignedTo ?? NONE) : context.userId
  );
  const [cardId, setCardId] = useState(
    task?.card ? String(task.card.id) : NONE
  );
  const due = task?.dueAt ? zonedParts(task.dueAt, timeZone) : null;
  const dueDate = task?.dueAt ? dayKey(task.dueAt, timeZone) : "";
  const dueTime =
    task?.dueAt && due && !isDayOnly(task.dueAt, timeZone)
      ? `${pad(due.hour)}:${pad(due.minute)}`
      : "";
  // A task's own client or card stays on the list even when the page
  // offers others (e.g. a card of another client).
  const cards = [
    ...(context.cards ?? []),
    ...(task?.card && !context.cards?.some((card) => card.id === task.card?.id)
      ? [{ id: task.card.id, title: task.card.title }]
      : []),
  ];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    const input: TaskInput = {
      title: field("title"),
      notes: field("notes"),
      dueDate: field("dueDate"),
      dueTime: field("dueTime"),
      assignedTo: assignedTo === NONE ? null : assignedTo,
      clientId,
      cardId: cardId === NONE ? null : Number(cardId),
    };

    startTransition(async () => {
      const result = task
        ? await updateTask(task.id, input)
        : await createTask(input);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(task ? "Seguimiento guardado" : "Seguimiento creado");
      onDone();
    });
  };

  const remove = () => {
    if (!task) {
      return;
    }

    startTransition(async () => {
      const result = await deleteTask(task.id);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Seguimiento borrado");
      onDone();
    });
  };

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="task-title">Qué hay que hacer</Label>
        <Input
          autoFocus
          defaultValue={task?.title ?? draft?.title ?? ""}
          id="task-title"
          maxLength={200}
          name="title"
          placeholder="Llamar para proponer la sesión de 6 meses"
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="task-date">Día</Label>
          <Input
            defaultValue={dueDate}
            id="task-date"
            name="dueDate"
            type="date"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="task-time">Hora (opcional)</Label>
          <Input
            defaultValue={dueTime}
            id="task-time"
            name="dueTime"
            type="time"
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="task-assignee">Responsable</Label>
        <Select onValueChange={setAssignedTo} value={assignedTo}>
          <SelectTrigger className="w-full" id="task-assignee">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {context.team.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.id === context.userId
                  ? `${member.name} (yo)`
                  : member.name}
              </SelectItem>
            ))}
            <SelectItem value={NONE}>Sin asignar</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {context.clients && (
        <div className="grid gap-2">
          <Label htmlFor="task-client">Cliente</Label>
          <ClientPicker
            clients={context.clients}
            onChange={setClientId}
            value={clientId}
          />
        </div>
      )}
      {cards.length > 0 && (
        <div className="grid gap-2">
          <Label htmlFor="task-card">Sesión (opcional)</Label>
          <Select onValueChange={setCardId} value={cardId}>
            <SelectTrigger className="w-full" id="task-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Ninguna</SelectItem>
              {cards.map((card) => (
                <SelectItem key={card.id} value={String(card.id)}>
                  {card.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="task-notes">Notas</Label>
        <Textarea
          className="min-h-20"
          defaultValue={task?.notes ?? draft?.notes ?? ""}
          id="task-notes"
          maxLength={2000}
          name="notes"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        {task ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={pending} type="button" variant="ghost">
                Borrar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Borrar este seguimiento?</AlertDialogTitle>
                <AlertDialogDescription>
                  «{task.title}». No se puede deshacer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={remove}>Borrar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <span />
        )}
        <Button disabled={pending} type="submit">
          {pending ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </form>
  );
};

export const TaskDialog = ({
  context,
  draft,
  onOpenChange,
  open,
  task,
}: {
  readonly context: TaskContext;
  readonly draft?: TaskDraft;
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
  readonly task: TaskView | null;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {task ? "Editar seguimiento" : "Nuevo seguimiento"}
        </DialogTitle>
        <DialogDescription>
          {context.fixedClient
            ? context.fixedClient.name
            : "Lo que alguien del equipo tiene que hacer, y cuándo."}
        </DialogDescription>
      </DialogHeader>
      {open && (
        <TaskForm
          context={context}
          draft={draft}
          key={task?.id ?? "new"}
          onDone={() => onOpenChange(false)}
          task={task}
        />
      )}
    </DialogContent>
  </Dialog>
);

/** Rows plus the edit dialog. */
export const TaskList = ({
  context,
  hideClient,
  tasks,
}: {
  readonly context: TaskContext;
  readonly hideClient?: boolean;
  readonly tasks: readonly TaskView[];
}) => {
  const [editing, setEditing] = useState<TaskView | null>(null);

  return (
    <>
      <ul className="divide-y border bg-card">
        {tasks.map((task) => (
          <TaskRow
            context={context}
            hideClient={hideClient}
            key={task.id}
            onEdit={setEditing}
            task={task}
          />
        ))}
      </ul>
      <TaskDialog
        context={context}
        onOpenChange={(open) => !open && setEditing(null)}
        open={editing !== null}
        task={editing}
      />
    </>
  );
};
