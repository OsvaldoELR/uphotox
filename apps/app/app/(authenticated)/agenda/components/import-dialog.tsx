"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { cn } from "@repo/design-system/lib/utils";
import { FileUpIcon, RepeatIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { importCalendarEvents } from "@/app/actions/calendar";
import { useTimeZone } from "@/components/time-zone";
import { entryTimeText } from "@/lib/calendar";
import { formatInZone } from "@/lib/dates";
import {
  type IcsResult,
  IMPORT_CHUNK,
  type ImportedEvent,
  mergeResults,
  parseIcs,
  skippedText,
} from "@/lib/ics-import";
import { isZip, unzipTexts } from "@/lib/zip";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ICS = /\.ics$/i;

type Kind = "block" | "event";

const KINDS: { id: Kind; label: string; hint: string }[] = [
  {
    id: "block",
    label: "Bloqueos",
    hint: "Esas horas quedan ocupadas: «Buscar hueco» y el formulario de reserva no las ofrecen.",
  },
  {
    id: "event",
    label: "Eventos",
    hint: "Solo se ven en la agenda; no impiden reservar a esa hora.",
  },
];

const chip = (active: boolean) =>
  cn(
    "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
    active
      ? "border-signal-ink/60 bg-signal/15 text-foreground"
      : "bg-secondary/80 text-muted-foreground hover:text-foreground"
  );

/** The .ics files of a file the person picked (.ics or a Google .zip). */
const readFile = async (file: File, timeZone: string): Promise<IcsResult> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const now = Date.now();

  if (isZip(bytes)) {
    const files = await unzipTexts(bytes, (name) => ICS.test(name));
    return mergeResults(
      files.map((entry) =>
        parseIcs(entry.text, {
          fileName: entry.name.split("/").at(-1)?.replace(ICS, "") ?? "",
          now,
          timeZone,
        })
      )
    );
  }

  return parseIcs(new TextDecoder().decode(bytes), {
    fileName: file.name.replace(ICS, ""),
    now,
    timeZone,
  });
};

/**
 * «Importar»: an .ics file (or the .zip Google Calendar exports) into the
 * agenda. The file is read in the browser; the person ticks what comes in
 * (all but «free» events at first) and chooses blocks or events.
 */
export const ImportDialog = ({ onClose }: { readonly onClose: () => void }) => {
  const timeZone = useTimeZone();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<IcsResult | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [kind, setKind] = useState<Kind>("block");
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  const calendars = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of result?.events ?? []) {
      counts.set(event.calendar, (counts.get(event.calendar) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [result]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      toast.error("El archivo pesa demasiado (máximo 15 MB).");
      return;
    }

    setReading(true);
    try {
      const read = await readFile(file, timeZone);
      if (read.events.length === 0) {
        const why = skippedText(read.skipped);
        toast.error(
          why
            ? `No hay nada que importar: ${why}.`
            : "No encontré eventos en ese archivo. ¿Es un .ics o el .zip de Google?"
        );
        return;
      }
      setResult(read);
      setSelected(
        new Set(read.events.filter((e) => !e.free).map((e) => e.uid))
      );
    } catch {
      toast.error(
        "No se pudo leer el archivo. ¿Es un .ics o el .zip de Google?"
      );
    } finally {
      setReading(false);
    }
  };

  const toggle = (uids: readonly string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      for (const uid of uids) {
        if (on) {
          next.add(uid);
        } else {
          next.delete(uid);
        }
      }
      return next;
    });

  const save = async () => {
    const chosen = (result?.events ?? []).filter((e) => selected.has(e.uid));
    let added = 0;
    let repeated = 0;

    for (let index = 0; index < chosen.length; index += IMPORT_CHUNK) {
      setSaving(`${index} de ${chosen.length}`);
      const outcome = await importCalendarEvents({
        kind,
        events: chosen
          .slice(index, index + IMPORT_CHUNK)
          .map(
            ({ allDay, end, endDay, notes, start, startDay, title, uid }) => ({
              allDay,
              end,
              endDay,
              notes,
              start,
              startDay,
              title,
              uid,
            })
          ),
      });

      if ("error" in outcome) {
        setSaving(null);
        toast.error(outcome.error);
        if (added) {
          router.refresh();
        }
        return;
      }

      added += outcome.added;
      repeated += outcome.repeated;
    }

    setSaving(null);
    const noun = kind === "block" ? "bloqueo" : "evento";
    toast.success(
      `${added === 1 ? `1 ${noun} añadido` : `${added} ${noun}s añadidos`}${
        repeated ? `; ${repeated} ya estaban en la agenda` : ""
      }.`
    );
    router.refresh();
    onClose();
  };

  const events = result?.events ?? [];
  const skipped = result ? skippedText(result.skipped) : "";

  return (
    <Dialog onOpenChange={(open) => !(open || saving) && onClose()} open>
      <DialogContent className="sm:max-w-2xl" data-import-dialog>
        <DialogHeader>
          <DialogTitle>Importar un calendario</DialogTitle>
          <DialogDescription>
            Trae las sesiones y citas que tienes en Google Calendar, en el
            Calendario del iPhone o en Outlook, para que nadie reserve encima.
            Solo entra lo que aún no ha pasado.
          </DialogDescription>
        </DialogHeader>

        <input
          accept=".ics,.zip,text/calendar,application/zip"
          className="hidden"
          data-import-file
          onChange={choose}
          ref={input}
          type="file"
        />

        {result ? (
          <div className="grid min-w-0 gap-4">
            <div className="grid gap-2">
              <div className="flex gap-1.5">
                {KINDS.map((entry) => (
                  <button
                    aria-pressed={kind === entry.id}
                    className={chip(kind === entry.id)}
                    data-import-kind={entry.id}
                    key={entry.id}
                    onClick={() => setKind(entry.id)}
                    type="button"
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <p className="text-muted-foreground text-xs">
                {KINDS.find((entry) => entry.id === kind)?.hint}
              </p>
            </div>

            {calendars.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {calendars.map(([name, count]) => {
                  const uids = events
                    .filter((e) => e.calendar === name)
                    .map((e) => e.uid);
                  const on = uids.every((uid) => selected.has(uid));
                  return (
                    <button
                      aria-pressed={on}
                      className={chip(on)}
                      data-import-calendar={name}
                      key={name}
                      onClick={() => toggle(uids, !on)}
                      type="button"
                    >
                      {name} · {count}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground" data-import-count>
                {selected.size} de {events.length} marcados
              </span>
              <span className="flex gap-1">
                <Button
                  onClick={() =>
                    toggle(
                      events.map((e) => e.uid),
                      true
                    )
                  }
                  size="sm"
                  variant="ghost"
                >
                  Todos
                </Button>
                <Button
                  onClick={() => setSelected(new Set())}
                  size="sm"
                  variant="ghost"
                >
                  Ninguno
                </Button>
              </span>
            </div>

            <ul
              className="max-h-[45vh] divide-y overflow-y-auto border"
              data-import-list
            >
              {events.map((event) => (
                <ImportRow
                  calendar={calendars.length > 1}
                  checked={selected.has(event.uid)}
                  event={event}
                  key={event.uid}
                  onChange={(on) => toggle([event.uid], on)}
                  timeZone={timeZone}
                />
              ))}
            </ul>

            {skipped && (
              <p className="text-muted-foreground text-xs" data-import-skipped>
                No entran: {skipped}.
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-3 text-sm">
            <ol className="grid list-decimal gap-1.5 pl-5 text-muted-foreground">
              <li>
                En Google Calendar, en el ordenador: la rueda de{" "}
                <strong className="text-foreground">Configuración</strong> →{" "}
                <strong className="text-foreground">Importar y exportar</strong>{" "}
                → <strong className="text-foreground">Exportar</strong>. Se
                descarga un archivo .zip.
              </li>
              <li>Súbelo aquí tal cual (o el .ics de un solo calendario).</li>
              <li>Marca lo que quieres traer y pulsa «Importar».</li>
            </ol>
            <p className="text-muted-foreground text-xs">
              Puedes repetirlo cuando quieras: lo que ya importaste no se
              duplica. Los cambios que hagas después en Google no llegan solos.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2">
          {result ? (
            <>
              <Button
                disabled={Boolean(saving)}
                onClick={() => {
                  setResult(null);
                  setSelected(new Set());
                }}
                variant="ghost"
              >
                Otro archivo
              </Button>
              <Button
                data-import-save
                disabled={selected.size === 0 || Boolean(saving)}
                onClick={save}
              >
                {saving ? `Importando… ${saving}` : `Importar ${selected.size}`}
              </Button>
            </>
          ) : (
            <Button
              data-import-pick
              disabled={reading}
              onClick={() => input.current?.click()}
            >
              <FileUpIcon />
              {reading ? "Leyendo…" : "Elegir archivo"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const ImportRow = ({
  calendar,
  checked,
  event,
  onChange,
  timeZone,
}: {
  readonly calendar: boolean;
  readonly checked: boolean;
  readonly event: ImportedEvent;
  readonly onChange: (on: boolean) => void;
  readonly timeZone: string;
}) => {
  const id = `import-${event.uid}`;
  const when = entryTimeText(
    {
      allDay: event.allDay,
      boardId: null,
      end: event.end,
      id: 0,
      kind: "block",
      memberId: null,
      start: event.start,
      title: event.title,
    },
    timeZone
  );

  return (
    <li
      className="flex items-start gap-3 px-3 py-2"
      data-import-row={event.uid}
    >
      <Checkbox
        checked={checked}
        className="mt-0.5"
        id={id}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <label className="grid min-w-0 flex-1 gap-0.5" htmlFor={id}>
        <span className="truncate font-medium text-sm">{event.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-muted-foreground text-xs">
          <span className="first-letter:uppercase">
            {formatInZone(event.start, timeZone, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
          <span>{when}</span>
          {event.repeats && (
            <span className="inline-flex items-center gap-1">
              <RepeatIcon className="size-3" />
              se repite
            </span>
          )}
          {event.free && <span>libre en el otro calendario</span>}
          {calendar && <span className="truncate">· {event.calendar}</span>}
        </span>
      </label>
    </li>
  );
};
