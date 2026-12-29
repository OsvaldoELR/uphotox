"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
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
import { RefreshCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type CampaignInput,
  countCampaignAudience,
  deleteCampaign,
  previewCampaign,
  saveCampaign,
  sendBroadcast,
  sendCampaignTest,
} from "@/app/actions/campaigns";
import type { AudienceCount } from "@/lib/campaign-send";
import {
  type Audience,
  FAMILY_FILTERS,
  MAX_SESSION_DAYS,
  MAX_UNPAID_DAYS,
  MERGE_FIELDS,
  MILESTONE_SETS,
  type MilestoneSet,
  type Trigger,
} from "@/lib/campaigns";
import { CLIENT_STATUSES, type ClientStatus } from "@/lib/crm";

export interface CampaignDraft {
  readonly audience: Audience;
  readonly body: string;
  readonly buttonLabel: string;
  readonly buttonUrl: string;
  readonly enabled: boolean;
  readonly heading: string;
  readonly id: number | null;
  readonly kind: "broadcast" | "automation";
  readonly name: string;
  /** Automations: false = it only creates the task. */
  readonly sendEmail: boolean;
  readonly subject: string;
  /** Automations: who gets the task (null = the studio owner). */
  readonly taskAssignee: string | null;
  /** Automations: title of the task it creates; null = no task. */
  readonly taskTitle: string | null;
  readonly trigger: Trigger | null;
}

export interface EditorOptions {
  readonly bookingUrl: string | null;
  /** Module Pagos: bookings may wait for a deposit. */
  readonly payments: boolean;
  readonly sessionTypes: readonly { id: number; name: string }[];
  readonly stages: readonly { id: number; label: string }[];
  readonly tags: readonly string[];
  /** Who can get an automation's tasks. */
  readonly team: readonly { id: string; name: string }[];
}

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const chip = (active: boolean) =>
  cn(
    "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors",
    active
      ? "border-signal-ink/60 bg-signal/15 text-foreground"
      : "bg-secondary/80 text-muted-foreground hover:text-foreground"
  );

const toggle = <T,>(list: readonly T[], value: T) =>
  list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];

// --- Audience ----------------------------------------------------------------------

const AudienceEditor = ({
  audience,
  onChange,
  options,
}: {
  readonly audience: Audience;
  readonly onChange: (audience: Audience) => void;
  readonly options: EditorOptions;
}) => {
  const [count, setCount] = useState<AudienceCount | null>(null);
  const [counting, startCounting] = useTransition();

  useEffect(() => {
    const timer = setTimeout(() => {
      startCounting(async () => {
        const result = await countCampaignAudience(audience);
        setCount("error" in result ? null : result.count);
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [audience]);

  return (
    <section className="grid gap-4" data-tour="campaign-audience">
      <span className={sectionLabel}>Para quién</span>
      <p className="text-muted-foreground text-xs">
        Sin marcar nada, a todos tus clientes con correo. Si marcas varias
        cosas, tienen que cumplirse todas; dentro de cada grupo, basta una.
      </p>

      {options.stages.length > 0 && (
        <div className="grid gap-2">
          <Label>En la etapa (tiene una tarjeta allí ahora)</Label>
          <div className="grid max-h-48 gap-1 overflow-y-auto border bg-field p-2">
            {options.stages.map((stage) => (
              <label
                className="flex cursor-pointer items-center gap-2 px-1 py-0.5 text-sm"
                htmlFor={`stage-${stage.id}`}
                key={stage.id}
              >
                <Checkbox
                  checked={audience.stageIds.includes(stage.id)}
                  id={`stage-${stage.id}`}
                  onCheckedChange={() =>
                    onChange({
                      ...audience,
                      stageIds: toggle(audience.stageIds, stage.id),
                    })
                  }
                />
                {stage.label}
              </label>
            ))}
          </div>
        </div>
      )}

      {options.tags.length > 0 && (
        <div className="grid gap-2">
          <Label>Con la etiqueta</Label>
          <div className="flex flex-wrap gap-1.5">
            {options.tags.map((tag) => (
              <button
                aria-pressed={audience.tags.includes(tag)}
                className={chip(audience.tags.includes(tag))}
                key={tag}
                onClick={() =>
                  onChange({ ...audience, tags: toggle(audience.tags, tag) })
                }
                type="button"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-2">
        <Label>Estado</Label>
        <div className="flex flex-wrap gap-1.5">
          {CLIENT_STATUSES.map((status) => (
            <button
              aria-pressed={audience.statuses.includes(status.id)}
              className={chip(audience.statuses.includes(status.id))}
              key={status.id}
              onClick={() =>
                onChange({
                  ...audience,
                  statuses: toggle<ClientStatus>(audience.statuses, status.id),
                })
              }
              title={status.hint}
              type="button"
            >
              {status.label}
            </button>
          ))}
        </div>
      </div>

      {options.sessionTypes.length > 0 && (
        <div className="grid gap-2">
          <Label>Tuvo o tiene una sesión de</Label>
          <div className="flex flex-wrap gap-1.5">
            {options.sessionTypes.map((type) => (
              <button
                aria-pressed={audience.sessionTypeIds.includes(type.id)}
                className={chip(audience.sessionTypeIds.includes(type.id))}
                key={type.id}
                onClick={() =>
                  onChange({
                    ...audience,
                    sessionTypeIds: toggle(audience.sessionTypeIds, type.id),
                  })
                }
                type="button"
              >
                {type.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-2">
        <Label>Fechas importantes</Label>
        <div className="flex flex-wrap gap-1.5">
          {FAMILY_FILTERS.map((family) => (
            <button
              aria-pressed={audience.family === family.id}
              className={chip(audience.family === family.id)}
              key={family.id}
              onClick={() => onChange({ ...audience, family: family.id })}
              type="button"
            >
              {family.label}
            </button>
          ))}
        </div>
      </div>

      <div
        aria-live="polite"
        className="border border-signal-ink/40 bg-signal/10 px-3 py-2 text-sm"
        data-testid="audience-count"
      >
        {count ? (
          <>
            Llegará a{" "}
            <span className="tabular font-bold">{count.reachable}</span>{" "}
            {count.reachable === 1 ? "cliente" : "clientes"}
            {count.withoutEmail > 0 && ` · ${count.withoutEmail} sin correo`}
            {count.unsubscribed > 0 && ` · ${count.unsubscribed} dados de baja`}
            {count.sample.length > 0 && (
              <span className="block text-muted-foreground text-xs">
                {count.sample.join(", ")}
                {count.reachable > count.sample.length ? "…" : ""}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">
            {counting ? "Contando…" : "—"}
          </span>
        )}
      </div>
    </section>
  );
};

// --- Trigger -----------------------------------------------------------------------

const TRIGGER_TYPES: { id: Trigger["type"]; label: string }[] = [
  { id: "milestone", label: "Meses y cumpleaños del niño/a" },
  { id: "due", label: "Fecha prevista de parto (bebé en camino)" },
  { id: "stage", label: "Días después de entrar en una etapa" },
  { id: "session", label: "Días antes de la sesión (recordatorio)" },
  { id: "unpaid", label: "Prereserva sin pagar (depósito)" },
];

const FAMILY_NOTE =
  "Las fechas salen de las fechas importantes de cada cliente (en su ficha; las rellena el formulario de reserva).";

const TRIGGER_NOTES: Record<Trigger["type"], string> = {
  milestone: FAMILY_NOTE,
  due: FAMILY_NOTE,
  stage: "Cuenta desde el día en que la tarjeta entró en la etapa.",
  session:
    "La fecha es la de la sesión en la tarjeta; si cambia, el recordatorio vuelve a salir para la nueva.",
  unpaid:
    "Cuenta desde que venció el plazo para pagar el depósito del formulario de reserva. Si pagó o confirmaste la reserva, no sale.",
};

const defaultTrigger = (
  type: Trigger["type"],
  stages: EditorOptions["stages"]
): Trigger | null => {
  if (type === "milestone") {
    return { type, daysBefore: 7, which: "all" };
  }

  if (type === "due") {
    return { type, days: -45 };
  }

  if (type === "session") {
    return { type, daysBefore: 2 };
  }

  if (type === "unpaid") {
    return { type, daysAfter: 1 };
  }

  const first = stages[0];
  return first ? { type, stageId: first.id, daysAfter: 7 } : null;
};

const TriggerEditor = ({
  enabled,
  onChange,
  onEnabled,
  payments,
  stages,
  trigger,
}: {
  readonly enabled: boolean;
  readonly onChange: (trigger: Trigger | null) => void;
  readonly onEnabled: (enabled: boolean) => void;
  readonly payments: boolean;
  readonly stages: EditorOptions["stages"];
  readonly trigger: Trigger | null;
}) => {
  const days = (value: string) => Math.max(0, Math.round(Number(value) || 0));

  return (
    <section className="grid gap-4" data-tour="campaign-trigger">
      <span className={sectionLabel}>Cuándo sale</span>
      <div className="grid gap-2">
        <Label htmlFor="trigger-type">Se envía según</Label>
        <Select
          onValueChange={(value) =>
            onChange(defaultTrigger(value as Trigger["type"], stages))
          }
          value={trigger?.type ?? "stage"}
        >
          <SelectTrigger className="w-full" id="trigger-type">
            <SelectValue placeholder="Elige" />
          </SelectTrigger>
          <SelectContent>
            {TRIGGER_TYPES.filter(
              (type) =>
                type.id !== "unpaid" || payments || trigger?.type === "unpaid"
            ).map((type) => (
              <SelectItem key={type.id} value={type.id}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {trigger?.type === "milestone" && (
        <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
          <div className="grid gap-2">
            <Label htmlFor="trigger-days">Días antes</Label>
            <Input
              id="trigger-days"
              max={90}
              min={0}
              onChange={(event) =>
                onChange({ ...trigger, daysBefore: days(event.target.value) })
              }
              type="number"
              value={trigger.daysBefore}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="trigger-which">De qué fechas</Label>
            <Select
              onValueChange={(value) =>
                onChange({ ...trigger, which: value as MilestoneSet })
              }
              value={trigger.which}
            >
              <SelectTrigger className="w-full" id="trigger-which">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MILESTONE_SETS.map((set) => (
                  <SelectItem key={set.id} value={set.id}>
                    {set.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {trigger?.type === "due" && (
        <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
          <div className="grid gap-2">
            <Label htmlFor="trigger-days">Días</Label>
            <Input
              id="trigger-days"
              max={280}
              min={0}
              onChange={(event) =>
                onChange({
                  ...trigger,
                  days: (trigger.days > 0 ? 1 : -1) * days(event.target.value),
                })
              }
              type="number"
              value={Math.abs(trigger.days)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="trigger-when">Respecto a la fecha prevista</Label>
            <Select
              onValueChange={(value) =>
                onChange({
                  ...trigger,
                  days: (value === "after" ? 1 : -1) * Math.abs(trigger.days),
                })
              }
              value={trigger.days > 0 ? "after" : "before"}
            >
              <SelectTrigger className="w-full" id="trigger-when">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="before">Antes del parto</SelectItem>
                <SelectItem value="after">Después del parto</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {trigger?.type === "session" && (
        <div className="grid gap-2 sm:max-w-[8rem]">
          <Label htmlFor="trigger-days">Días antes</Label>
          <Input
            id="trigger-days"
            max={MAX_SESSION_DAYS}
            min={0}
            onChange={(event) =>
              onChange({
                ...trigger,
                daysBefore: Math.min(
                  MAX_SESSION_DAYS,
                  days(event.target.value)
                ),
              })
            }
            type="number"
            value={trigger.daysBefore}
          />
        </div>
      )}

      {trigger?.type === "unpaid" && (
        <div className="grid gap-2 sm:max-w-[8rem]">
          <Label htmlFor="trigger-days">Días después</Label>
          <Input
            id="trigger-days"
            max={MAX_UNPAID_DAYS}
            min={1}
            onChange={(event) =>
              onChange({
                ...trigger,
                daysAfter: Math.min(
                  MAX_UNPAID_DAYS,
                  Math.max(1, days(event.target.value))
                ),
              })
            }
            type="number"
            value={trigger.daysAfter}
          />
        </div>
      )}

      {(trigger?.type === "stage" || !trigger) &&
        (stages.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Crea primero un tablero con etapas.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
            <div className="grid gap-2">
              <Label htmlFor="trigger-days">Días después</Label>
              <Input
                id="trigger-days"
                max={365}
                min={0}
                onChange={(event) =>
                  onChange({
                    type: "stage",
                    stageId:
                      trigger?.type === "stage"
                        ? trigger.stageId
                        : (stages[0]?.id ?? 0),
                    daysAfter: days(event.target.value),
                  })
                }
                type="number"
                value={trigger?.type === "stage" ? trigger.daysAfter : 7}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="trigger-stage">De entrar en la etapa</Label>
              <Select
                onValueChange={(value) =>
                  onChange({
                    type: "stage",
                    stageId: Number(value),
                    daysAfter:
                      trigger?.type === "stage" ? trigger.daysAfter : 7,
                  })
                }
                value={
                  trigger?.type === "stage"
                    ? String(trigger.stageId)
                    : undefined
                }
              >
                <SelectTrigger className="w-full" id="trigger-stage">
                  <SelectValue placeholder="Elige la etapa" />
                </SelectTrigger>
                <SelectContent>
                  {stages.map((stage) => (
                    <SelectItem key={stage.id} value={String(stage.id)}>
                      {stage.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ))}

      <p className="text-muted-foreground text-xs">
        Sale cada mañana (sobre las 9 o 10, hora del Este) a quien le toque ese
        día; a cada cliente, una sola vez por fecha.{" "}
        {TRIGGER_NOTES[trigger?.type ?? "stage"]}
      </p>
      <div className="flex items-center justify-between gap-3 border p-3">
        <Label className="cursor-pointer" htmlFor="campaign-enabled">
          Encendida
        </Label>
        <Switch
          checked={enabled}
          id="campaign-enabled"
          onCheckedChange={onEnabled}
        />
      </div>
    </section>
  );
};

// --- Actions (automations) -----------------------------------------------------------

const DEFAULT_TASK = "Escribir a {nombre} por WhatsApp";

const ActionsEditor = ({
  draft,
  onChange,
  team,
}: {
  readonly draft: CampaignDraft;
  readonly onChange: (changes: Partial<CampaignDraft>) => void;
  readonly team: EditorOptions["team"];
}) => (
  <section className="grid gap-4" data-tour="campaign-actions">
    <span className={sectionLabel}>Qué hace</span>
    <div className="flex items-center justify-between gap-3 border p-3">
      <div className="grid gap-0.5">
        <Label className="cursor-pointer" htmlFor="campaign-send-email">
          Mandar un correo al cliente
        </Label>
        <span className="text-muted-foreground text-xs">
          Con la marca de tu estudio. Solo a quien tiene correo y no se dio de
          baja.
        </span>
      </div>
      <Switch
        checked={draft.sendEmail}
        id="campaign-send-email"
        onCheckedChange={(sendEmail) => onChange({ sendEmail })}
      />
    </div>
    <div className="grid gap-3 border p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="grid gap-0.5">
          <Label className="cursor-pointer" htmlFor="campaign-task">
            Crear una tarea para el equipo
          </Label>
          <span className="text-muted-foreground text-xs">
            Sale en Marketing → Tareas, en el Panel y en la ficha del cliente:
            para llamar o escribir por WhatsApp. También para clientes sin
            correo.
          </span>
        </div>
        <Switch
          checked={draft.taskTitle !== null}
          id="campaign-task"
          onCheckedChange={(on) =>
            onChange({ taskTitle: on ? DEFAULT_TASK : null })
          }
        />
      </div>
      {draft.taskTitle !== null && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="grid gap-2">
            <Label htmlFor="campaign-task-title">Tarea</Label>
            <Input
              id="campaign-task-title"
              maxLength={200}
              onChange={(event) => onChange({ taskTitle: event.target.value })}
              value={draft.taskTitle}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground text-xs">Insertar:</span>
              {MERGE_FIELDS.map((field) => (
                <button
                  className={chip(false)}
                  key={field.key}
                  onClick={() =>
                    onChange({
                      taskTitle: `${draft.taskTitle ?? ""}{${field.key}}`,
                    })
                  }
                  title={field.hint}
                  type="button"
                >
                  {`{${field.key}}`}
                </button>
              ))}
            </div>
          </div>
          <div className="grid content-start gap-2">
            <Label htmlFor="campaign-task-assignee">Para</Label>
            <Select
              onValueChange={(value) => onChange({ taskAssignee: value })}
              value={draft.taskAssignee ?? undefined}
            >
              <SelectTrigger className="w-full" id="campaign-task-assignee">
                <SelectValue placeholder="La dueña del estudio" />
              </SelectTrigger>
              <SelectContent>
                {team.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  </section>
);

// --- Editor ------------------------------------------------------------------------

interface CampaignEditorProperties {
  readonly channelOn: boolean;
  readonly draft: CampaignDraft;
  readonly memberEmail: string | null;
  readonly options: EditorOptions;
}

export const CampaignEditor = ({
  channelOn,
  draft: initial,
  memberEmail,
  options,
}: CampaignEditorProperties) => {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [previewing, startPreview] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // Broadcasts always email; an automation may only create tasks.
  const emailOn = draft.kind === "broadcast" || draft.sendEmail;

  const set = <K extends keyof CampaignDraft>(
    key: K,
    value: CampaignDraft[K]
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const input = useCallback(
    (): CampaignInput => ({
      kind: draft.kind,
      name: draft.name,
      subject: draft.subject,
      heading: draft.heading,
      body: draft.body,
      buttonLabel: draft.buttonLabel,
      buttonUrl: draft.buttonUrl,
      audience: draft.audience,
      trigger: draft.trigger,
      enabled: draft.enabled,
      sendEmail: draft.sendEmail,
      taskTitle: draft.taskTitle,
      taskAssignee: draft.taskAssignee,
    }),
    [draft]
  );

  // The preview follows the text, a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      startPreview(async () => {
        const result = await previewCampaign(input());
        if (!("error" in result)) {
          setPreview(result.html);
        }
      });
    }, 700);
    return () => clearTimeout(timer);
  }, [input]);

  // The frame takes the email's own height (between 320 and 1400 px) each
  // time a new preview loads in it.
  const previewFrame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const frame = previewFrame.current;
    if (!frame) {
      return;
    }
    const fit = () => {
      const height = frame.contentDocument?.documentElement.scrollHeight;
      if (height) {
        frame.style.height = `${Math.min(Math.max(height, 320), 1400)}px`;
      }
    };
    frame.addEventListener("load", fit);
    return () => frame.removeEventListener("load", fit);
  }, []);

  const insertField = (key: string) => {
    const field = `{${key}}`;
    const element = bodyRef.current;
    const start = element?.selectionStart ?? draft.body.length;
    const end = element?.selectionEnd ?? draft.body.length;
    set(
      "body",
      `${draft.body.slice(0, start)}${field}${draft.body.slice(end)}`
    );
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + field.length, start + field.length);
    });
  };

  const save = (then?: (id: number) => Promise<void> | void) => {
    startTransition(async () => {
      const result = await saveCampaign(draft.id, input());

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      if (then) {
        await then(result.id);
        return;
      }

      toast.success(
        draft.kind === "automation"
          ? "Automatización guardada"
          : "Envío guardado"
      );

      if (draft.id === null) {
        router.replace(`/campanas/${result.id}`);
      }
    });
  };

  const sendNow = () =>
    save(async (id) => {
      const result = await sendBroadcast(id);

      if ("error" in result) {
        toast.error(result.error);
        router.replace(`/campanas/${id}`);
        return;
      }

      toast.success(
        result.queued === 1
          ? "Enviando a 1 cliente"
          : `Enviando a ${result.queued} clientes`
      );
      router.replace(`/campanas/${id}`);
      router.refresh();
    });

  const sendTest = () => {
    startTransition(async () => {
      const result = await sendCampaignTest(input());

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(`Prueba enviada a ${result.to}`);
    });
  };

  const remove = () => {
    if (draft.id === null) {
      return;
    }

    const id = draft.id;
    startTransition(async () => {
      const result = await deleteCampaign(id);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Borrado");
      router.push(
        draft.kind === "automation" ? "/campanas" : "/campanas/envios"
      );
    });
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel className="grid gap-8 p-5">
        <div className="grid gap-2">
          <Label htmlFor="campaign-name">Nombre (solo lo ves tú)</Label>
          <Input
            id="campaign-name"
            maxLength={120}
            onChange={(event) => set("name", event.target.value)}
            value={draft.name}
          />
        </div>

        {draft.kind === "broadcast" ? (
          <AudienceEditor
            audience={draft.audience}
            onChange={(audience) => set("audience", audience)}
            options={options}
          />
        ) : (
          <TriggerEditor
            enabled={draft.enabled}
            onChange={(trigger) => set("trigger", trigger)}
            onEnabled={(enabled) => set("enabled", enabled)}
            payments={options.payments}
            stages={options.stages}
            trigger={draft.trigger}
          />
        )}

        {draft.kind === "automation" && (
          <ActionsEditor
            draft={draft}
            onChange={(changes) =>
              setDraft((current) => ({ ...current, ...changes }))
            }
            team={options.team}
          />
        )}

        <section
          className={cn("grid gap-4", !emailOn && "hidden")}
          data-tour="campaign-email"
        >
          <span className={sectionLabel}>El correo</span>
          <div className="grid gap-2">
            <Label htmlFor="campaign-subject">Asunto</Label>
            <Input
              id="campaign-subject"
              maxLength={200}
              onChange={(event) => set("subject", event.target.value)}
              value={draft.subject}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="campaign-heading">Título (opcional)</Label>
            <Input
              id="campaign-heading"
              maxLength={120}
              onChange={(event) => set("heading", event.target.value)}
              value={draft.heading}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="campaign-body">Texto</Label>
            <Textarea
              className="min-h-48"
              id="campaign-body"
              maxLength={5000}
              onChange={(event) => set("body", event.target.value)}
              ref={bodyRef}
              value={draft.body}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground text-xs">Insertar:</span>
              {MERGE_FIELDS.map((field) => (
                <button
                  className={chip(false)}
                  key={field.key}
                  onClick={() => insertField(field.key)}
                  title={field.hint}
                  type="button"
                >
                  {`{${field.key}}`}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <div className="grid gap-2">
              <Label htmlFor="campaign-button">Botón (opcional)</Label>
              <Input
                id="campaign-button"
                maxLength={40}
                onChange={(event) => set("buttonLabel", event.target.value)}
                placeholder="Reservar sesión"
                value={draft.buttonLabel}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="campaign-url">Enlace del botón</Label>
              <Input
                id="campaign-url"
                maxLength={500}
                onChange={(event) => set("buttonUrl", event.target.value)}
                placeholder="https://"
                type="url"
                value={draft.buttonUrl}
              />
            </div>
          </div>
          {options.bookingUrl && draft.buttonUrl !== options.bookingUrl && (
            <button
              className="justify-self-start text-signal-ink text-xs underline"
              onClick={() => {
                set("buttonUrl", options.bookingUrl ?? "");
                if (!draft.buttonLabel) {
                  set("buttonLabel", "Reservar sesión");
                }
              }}
              type="button"
            >
              Usar el enlace de tu formulario de reserva
            </button>
          )}
          <p className="text-muted-foreground text-xs">
            Debajo va siempre el botón de WhatsApp del estudio (si lo tienes en
            Ajustes → Estudio), tu dirección postal y el enlace para darse de
            baja.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          {draft.id === null ? (
            <span />
          ) : (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button disabled={pending} type="button" variant="ghost">
                  Borrar
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Borrar «{draft.name}»?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Se borra también el registro de sus envíos. No se puede
                    deshacer.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={remove}>Borrar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <div className="flex flex-wrap gap-2" data-tour="campaign-save">
            <Button
              className={cn(!emailOn && "hidden")}
              disabled={pending || !memberEmail}
              onClick={sendTest}
              title={memberEmail ? `A ${memberEmail}` : undefined}
              type="button"
              variant="outline"
            >
              Enviarme una prueba
            </Button>
            <Button
              disabled={pending}
              onClick={() => save()}
              type="button"
              variant={draft.kind === "broadcast" ? "outline" : "default"}
            >
              {pending ? "Guardando..." : "Guardar"}
            </Button>
            {draft.kind === "broadcast" && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button disabled={pending || !channelOn} type="button">
                    Enviar ahora
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      ¿Enviar «{draft.subject}»?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Sale ya a los clientes que cumplen los filtros (el número
                      está bajo «Para quién»). Después no se puede cambiar.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={sendNow}>
                      Enviar
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>
      </Panel>

      {!emailOn && (
        <Panel className="grid gap-2 p-5 text-sm">
          <span className={sectionLabel}>Sin correo</span>
          <p className="text-muted-foreground">
            Esta automatización no escribe al cliente: cada mañana crea la tarea
            «{draft.taskTitle}» para{" "}
            {options.team.find((member) => member.id === draft.taskAssignee)
              ?.name ?? "la dueña del estudio"}{" "}
            con cada cliente al que le toca.
          </p>
        </Panel>
      )}
      <div
        className={cn("grid gap-2 xl:sticky xl:top-4", !emailOn && "hidden")}
        data-tour="campaign-preview"
      >
        <div className="flex items-center justify-between gap-2">
          <span className={sectionLabel}>
            Vista previa · con datos de ejemplo
          </span>
          <RefreshCwIcon
            aria-hidden="true"
            className={cn(
              "size-3.5 text-muted-foreground",
              previewing && "animate-spin"
            )}
          />
        </div>
        <iframe
          className="h-[480px] w-full border bg-white"
          ref={previewFrame}
          // Same origin (still no scripts) so the frame can take the email's
          // height instead of a fixed one with a blank gap under it.
          sandbox="allow-same-origin"
          srcDoc={preview ?? ""}
          title="Vista previa del correo"
        />
      </div>
    </div>
  );
};
