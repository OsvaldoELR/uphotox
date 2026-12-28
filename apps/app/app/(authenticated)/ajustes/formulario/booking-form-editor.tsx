"use client";

import {
  DragDropContext,
  Draggable,
  type DraggableProvided,
  Droppable,
  type DropResult,
} from "@hello-pangea/dnd";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import {
  CopyIcon,
  ExternalLinkIcon,
  GripVerticalIcon,
  PencilIcon,
  PlusIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import {
  type FormEvent,
  type ReactNode,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/actions/boards";
import {
  addSuggestedQuestions,
  createBookingForm,
  removeBookingQuestion,
  removeFormCover,
  reorderBookingQuestions,
  saveBookingQuestion,
  updateBookingForm,
  uploadFormCover,
} from "@/app/actions/booking-settings";
import { BrandImageField } from "@/components/brand-image-field";
import { FormPreview, type PreviewBrand } from "@/components/brand-previews";
import { useTimeZone } from "@/components/time-zone";
import {
  type BookingQuestion,
  hasOptions,
  isQuestionFill,
  isQuestionKind,
  MAX_FORM_TEXT,
  MAX_FORM_TITLE,
  MAX_QUESTION_HELP,
  MAX_QUESTION_LABEL,
  parseOptions,
  QUESTION_FILLS,
  QUESTION_KIND_LABELS,
  QUESTION_KINDS,
  type QuestionFill,
  type QuestionKind,
  questionsFor,
  slugProblem,
} from "@/lib/booking";
import type { ScheduleMode, StudioBookingForm } from "@/lib/booking-data";
import { HOLD_HOURS, MAX_DEPOSIT_POLICY } from "@/lib/booking-deposit";
import { formatInZone } from "@/lib/dates";
import { ShareForm } from "./share-form";

export interface FormBoard {
  readonly id: number;
  readonly name: string;
  readonly stages: readonly { readonly id: number; readonly name: string }[];
}

export interface FormPackage {
  /** False when deactivated in the catalog. */
  readonly active: boolean;
  readonly id: number;
  /** «12 fotos digitales · $345». */
  readonly label: string;
}

export interface FormSessionType {
  /** False when deactivated in the catalog: not offered, questions kept. */
  readonly active: boolean;
  readonly id: number;
  readonly name: string;
  readonly packages: readonly FormPackage[];
}

const activeTypes = (types: readonly FormSessionType[]) =>
  types.filter((type) => type.active);

const COMMON = "common";
const SPACES = /\s+/g;
const FIRST_STAGE = "first";

const sectionTitle = "font-bold font-mono text-sm uppercase tracking-[0.12em]";

const tab =
  "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors";

const DATE_TIME: Intl.DateTimeFormatOptions = {
  dateStyle: "medium",
  timeStyle: "short",
};

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Enlace copiado");
  } catch {
    toast.error("No se pudo copiar; selecciónalo y cópialo a mano.");
  }
};

const useRun = () => {
  const [pending, startTransition] = useTransition();

  const run = (
    action: () => Promise<ActionResult>,
    success?: string,
    then?: () => void
  ) =>
    startTransition(async () => {
      const result = await action();

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      if (success) {
        toast.success(success);
      }

      then?.();
    });

  return { pending, run };
};

// --- Not created yet ---------------------------------------------------------------------

const CreateForm = ({
  types,
}: {
  readonly types: readonly FormSessionType[];
}) => {
  const { pending, run } = useRun();

  return (
    <Panel className="flex max-w-2xl flex-col gap-4 p-6">
      <p className="text-sm">
        Tus clientes reservan desde un enlace tuyo: eligen la sesión, el paquete
        y los extras de tus ofertas, responden unas preguntas y dejan su nombre,
        WhatsApp y correo. Cada reserva crea el cliente y su tarjeta con todo ya
        puesto.
      </p>
      <p className="text-muted-foreground text-sm">
        {activeTypes(types).length === 0
          ? "Primero crea tus ofertas (tipos de sesión y paquetes): el formulario se arma con ellas."
          : "Se crea apagado y con preguntas sugeridas para cada tipo de sesión, que luego puedes cambiar."}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={pending}
          onClick={() => run(createBookingForm, "Formulario creado")}
        >
          Crear formulario
        </Button>
        {activeTypes(types).length === 0 ? (
          <Button asChild variant="outline">
            <Link href="/ajustes/ofertas">Ir a Ofertas</Link>
          </Button>
        ) : null}
      </div>
    </Panel>
  );
};

// --- Address, destination and texts ---------------------------------------------------------

const Field = ({
  children,
  hint,
  htmlFor,
  label,
}: {
  readonly children: ReactNode;
  readonly hint?: string;
  readonly htmlFor: string;
  readonly label: string;
}) => (
  <div className="grid gap-2">
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
    {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
  </div>
);

const Destination = ({
  boardId,
  boards,
  onBoard,
  onStage,
  stageId,
}: {
  readonly boardId: number | null;
  readonly boards: readonly FormBoard[];
  readonly onBoard: (boardId: number) => void;
  readonly onStage: (stageId: number | null) => void;
  readonly stageId: number | null;
}) => {
  const stages = boards.find((board) => board.id === boardId)?.stages ?? [];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field htmlFor="booking-board" label="Tablero de destino">
        <Select
          onValueChange={(value) => onBoard(Number(value))}
          value={boardId ? String(boardId) : undefined}
        >
          <SelectTrigger className="w-full" id="booking-board">
            <SelectValue placeholder="Elige un tablero" />
          </SelectTrigger>
          <SelectContent>
            {boards.map((board) => (
              <SelectItem key={board.id} value={String(board.id)}>
                {board.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field htmlFor="booking-stage" label="Etapa de entrada">
        <Select
          disabled={stages.length === 0}
          onValueChange={(value) =>
            onStage(value === FIRST_STAGE ? null : Number(value))
          }
          value={stageId ? String(stageId) : FIRST_STAGE}
        >
          <SelectTrigger className="w-full" id="booking-stage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={FIRST_STAGE}>La primera del tablero</SelectItem>
            {stages.map((stage) => (
              <SelectItem key={stage.id} value={String(stage.id)}>
                {stage.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
};

const SCHEDULE_MODES: {
  hint: string;
  id: ScheduleMode;
  label: string;
}[] = [
  {
    id: "off",
    label: "Sin fecha",
    hint: "El cliente no elige fecha: la acuerdas tú después (por WhatsApp).",
  },
  {
    id: "direct",
    label: "Reserva directa",
    hint: "El cliente elige una hora libre de tu agenda y queda reservada.",
  },
  {
    id: "request",
    label: "Solicitud",
    hint: "El cliente propone una hora libre y tú la confirmas en la tarjeta.",
  },
];

/** «Fecha y hora»: whether (and how) the client picks a date. */
const ScheduleField = ({
  onChange,
  value,
}: {
  readonly onChange: (mode: ScheduleMode) => void;
  readonly value: ScheduleMode;
}) => (
  <fieldset
    className="grid gap-2 border p-3"
    data-schedule-mode
    data-tour="form-schedule"
  >
    <legend className="px-1 font-mono font-semibold text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
      Fecha y hora
    </legend>
    {SCHEDULE_MODES.map((mode) => (
      <label
        className="flex cursor-pointer items-start gap-3 py-1"
        htmlFor={`schedule-${mode.id}`}
        key={mode.id}
      >
        <input
          checked={value === mode.id}
          className="mt-1 accent-[var(--signal-ink)]"
          id={`schedule-${mode.id}`}
          name="schedule-mode"
          onChange={() => onChange(mode.id)}
          type="radio"
        />
        <span className="grid gap-0.5">
          <span className="font-medium text-sm">{mode.label}</span>
          <span className="text-muted-foreground text-sm">{mode.hint}</span>
        </span>
      </label>
    ))}
    {value === "off" ? null : (
      <p className="text-muted-foreground text-xs">
        Las horas libres salen de Ajustes → Agenda (horario, duración de cada
        sesión, margen) y de lo que ya hay en tu agenda.
      </p>
    )}
  </fieldset>
);

/** What asking for a deposit still needs (null = no module Pagos). */
export interface DepositReadiness {
  /** A deposit is set in Ajustes → Pagos (studio or some session type). */
  readonly amount: boolean;
  /** The studio can charge cards. */
  readonly charging: boolean;
}

interface DepositValue {
  readonly enabled: boolean;
  readonly holdHours: number;
  readonly policy: string;
  readonly reminder: boolean;
}

/** «Depósito al reservar»: a second step after the booking is saved. */
const DepositField = ({
  onChange,
  ready,
  request,
  value,
}: {
  readonly onChange: (value: DepositValue) => void;
  readonly ready: DepositReadiness;
  /** The form takes proposals: the deposit is asked from the card. */
  readonly request: boolean;
  readonly value: DepositValue;
}) => {
  const missing = !(ready.charging && ready.amount);

  return (
    <section className="grid gap-4 border p-3" data-booking-deposit>
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1">
          <Label htmlFor="booking-deposit">Pedir un depósito al reservar</Label>
          <p className="text-muted-foreground text-sm">
            El cliente envía el formulario como siempre y tú ya tienes sus
            datos. Después ve el depósito para asegurar su fecha: lo paga ahí
            mismo o más tarde, desde el enlace que le llega por correo.
          </p>
        </div>
        <Switch
          checked={value.enabled}
          disabled={missing && !value.enabled}
          id="booking-deposit"
          onCheckedChange={(enabled) => onChange({ ...value, enabled })}
        />
      </div>
      {missing ? (
        <p className="border border-flare/40 bg-flare/10 px-3 py-2 text-sm">
          {ready.charging
            ? "Primero elige cuánto pides de depósito en "
            : "Primero activa los cobros con tarjeta en "}
          <Link className="underline underline-offset-4" href="/ajustes/pagos">
            Ajustes → Pagos
          </Link>
          .
        </p>
      ) : null}
      {value.enabled && request ? (
        <p className="border border-flare/40 bg-flare/10 px-3 py-2 text-sm">
          Con «Solicitud», el depósito no se pide en el formulario: confirma
          primero la fecha y pídelo desde la tarjeta con «Pedir un pago».
        </p>
      ) : null}
      {value.enabled ? (
        <>
          <div className="grid gap-2">
            <Label htmlFor="booking-hold">
              ¿Cuánto tiempo guardas la fecha sin pagar?
            </Label>
            <select
              className="h-9 w-fit border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
              id="booking-hold"
              onChange={(event) =>
                onChange({ ...value, holdHours: Number(event.target.value) })
              }
              value={value.holdHours}
            >
              {HOLD_HOURS.map((hours) => (
                <option key={hours} value={hours}>
                  {hours} horas
                </option>
              ))}
            </select>
            <p className="text-muted-foreground text-xs">
              Si no paga a tiempo, la hora vuelve a quedar libre. El cliente y
              su tarjeta se quedan, para que le escribas.
            </p>
          </div>
          <div className="flex items-start justify-between gap-4">
            <div className="grid gap-1">
              <Label htmlFor="booking-deposit-reminder">Recordárselo</Label>
              <p className="text-muted-foreground text-sm">
                Un correo por la mañana (sobre las 9 o 10, hora del Este) si aún
                no pagó y su fecha sigue guardada. Con 2 horas casi nunca llega
                a salir.
              </p>
            </div>
            <Switch
              checked={value.reminder}
              id="booking-deposit-reminder"
              onCheckedChange={(reminder) => onChange({ ...value, reminder })}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="booking-policy">
              Política de cancelación (opcional)
            </Label>
            <Textarea
              id="booking-policy"
              maxLength={MAX_DEPOSIT_POLICY}
              onChange={(event) =>
                onChange({ ...value, policy: event.target.value })
              }
              placeholder="Ej.: el depósito no se devuelve si cancelas con menos de 48 horas. Puedes cambiar la fecha una vez sin costo."
              rows={3}
              value={value.policy}
            />
            <p className="text-muted-foreground text-xs">
              El cliente la lee junto al depósito y en sus correos.
            </p>
          </div>
        </>
      ) : null}
    </section>
  );
};

const FormSettings = ({
  appUrl,
  boards,
  calendar,
  deposit: depositReady,
  form,
}: {
  readonly appUrl: string;
  readonly boards: readonly FormBoard[];
  readonly calendar: boolean;
  readonly deposit: DepositReadiness | null;
  readonly form: StudioBookingForm;
}) => {
  const timeZone = useTimeZone();
  const { pending, run } = useRun();
  const [enabled, setEnabled] = useState(form.enabled);
  const [slug, setSlug] = useState(form.slug);
  const [boardId, setBoardId] = useState(form.boardId);
  const [stageId, setStageId] = useState(form.stageId);
  const [title, setTitle] = useState(form.title);
  const [intro, setIntro] = useState(form.intro ?? "");
  const [thanks, setThanks] = useState(form.thanks ?? "");
  const [emailRequired, setEmailRequired] = useState(form.emailRequired);
  const [scheduleMode, setScheduleMode] = useState(form.scheduleMode);
  const [deposit, setDeposit] = useState({
    ...form.deposit,
    policy: form.deposit.policy ?? "",
  });

  const url = `${appUrl}/reservar/${form.slug}`;
  const values = (on: boolean) => ({
    slug,
    enabled: on,
    boardId,
    stageId,
    title,
    intro,
    thanks,
    emailRequired,
    scheduleMode,
    deposit,
  });

  const save = (event: FormEvent) => {
    event.preventDefault();
    run(() => updateBookingForm(values(enabled)), "Formulario guardado");
  };

  const toggle = (on: boolean) =>
    run(
      () => updateBookingForm(values(on)),
      on ? "Formulario encendido: ya recibe reservas" : "Formulario apagado",
      () => setEnabled(on)
    );

  const slugIssue = slug === form.slug ? null : slugProblem(slug);

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div
        className="flex items-start justify-between gap-4 border p-3"
        data-tour="form-enabled"
      >
        <div className="grid gap-1">
          <Label htmlFor="booking-enabled">Recibir reservas</Label>
          <p className="text-muted-foreground text-sm">
            {enabled
              ? "Encendido: quien abra el enlace puede reservar."
              : "Apagado: el enlace dice que las reservas están cerradas. Tú puedes verlo con «Vista previa»."}
          </p>
        </div>
        <Switch
          checked={enabled}
          disabled={pending}
          id="booking-enabled"
          onCheckedChange={toggle}
        />
      </div>

      <div className="grid gap-2">
        <Label>Enlace del formulario</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            className="min-w-0 flex-1 font-mono text-xs"
            onFocus={(event) => event.currentTarget.select()}
            readOnly
            value={url}
          />
          <Button
            aria-label="Copiar enlace"
            onClick={() => copy(url)}
            size="icon"
            type="button"
            variant="outline"
          >
            <CopyIcon />
          </Button>
          <Button asChild type="button" variant="outline">
            <a
              href={enabled ? url : `${url}?vista=previa`}
              rel="noopener"
              target="_blank"
            >
              <ExternalLinkIcon />
              {enabled ? "Abrir" : "Vista previa"}
            </a>
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          Ponlo en la bio de Instagram, en tu web o mándalo por WhatsApp.
          {form.lastReceivedAt
            ? ` Última reserva: ${formatInZone(form.lastReceivedAt, timeZone, DATE_TIME)}.`
            : ""}
        </p>
      </div>

      <Field
        hint={
          slugIssue ??
          "Minúsculas, números y guiones. Si la cambias, el enlace anterior deja de funcionar."
        }
        htmlFor="booking-slug"
        label="Dirección"
      >
        <div className="flex items-center gap-2">
          <span className="shrink-0 font-mono text-muted-foreground text-xs">
            /reservar/
          </span>
          <Input
            aria-invalid={Boolean(slugIssue)}
            className="font-mono"
            id="booking-slug"
            maxLength={40}
            onChange={(event) =>
              setSlug(event.target.value.toLowerCase().replace(SPACES, "-"))
            }
            value={slug}
          />
        </div>
      </Field>

      <Destination
        boardId={boardId}
        boards={boards}
        onBoard={(id) => {
          setBoardId(id);
          setStageId(null);
        }}
        onStage={setStageId}
        stageId={stageId}
      />

      <Field htmlFor="booking-title" label="Título">
        <Input
          id="booking-title"
          maxLength={MAX_FORM_TITLE}
          onChange={(event) => setTitle(event.target.value)}
          value={title}
        />
      </Field>
      <Field
        hint="Opcional. Sale debajo del título, en el primer paso."
        htmlFor="booking-intro"
        label="Texto de bienvenida"
      >
        <Textarea
          id="booking-intro"
          maxLength={MAX_FORM_TEXT}
          onChange={(event) => setIntro(event.target.value)}
          placeholder="Cuéntanos qué sesión quieres y te escribimos por WhatsApp para darte fecha."
          rows={3}
          value={intro}
        />
      </Field>
      <Field
        hint="Opcional. Si lo dejas vacío: «Gracias, Ana. Te escribiremos por WhatsApp para confirmar la fecha y los detalles de tu sesión.»"
        htmlFor="booking-thanks"
        label="Mensaje al recibir la reserva"
      >
        <Textarea
          id="booking-thanks"
          maxLength={MAX_FORM_TEXT}
          onChange={(event) => setThanks(event.target.value)}
          rows={3}
          value={thanks}
        />
      </Field>

      <div className="flex items-start justify-between gap-4 border p-3">
        <div className="grid gap-1">
          <Label htmlFor="booking-email-required">Correo obligatorio</Label>
          <p className="text-muted-foreground text-sm">
            Con el correo le llegan los avisos y la galería. Apágalo si trabajas
            solo por WhatsApp.
          </p>
        </div>
        <Switch
          checked={emailRequired}
          id="booking-email-required"
          onCheckedChange={setEmailRequired}
        />
      </div>

      {calendar ? (
        <ScheduleField onChange={setScheduleMode} value={scheduleMode} />
      ) : null}

      {depositReady ? (
        <DepositField
          onChange={setDeposit}
          ready={depositReady}
          request={calendar && scheduleMode === "request"}
          value={deposit}
        />
      ) : null}

      <Button
        className="w-fit"
        disabled={pending || Boolean(slugIssue)}
        type="submit"
      >
        Guardar
      </Button>
    </form>
  );
};

// --- Questions ---------------------------------------------------------------------------

interface QuestionDialogState {
  readonly question: BookingQuestion | null;
  readonly sessionTypeId: number | null;
  /** The list's session type (null = common questions). */
  readonly type: FormSessionType | null;
}

const ALL_PACKAGES = "all";
const SOME_PACKAGES = "some";

/**
 * «¿Con qué paquetes?»: a session type's question can be asked only with
 * some of its packages («¿Estudio o exterior?» only with the 12-photo ones).
 */
const PackagePicker = ({
  onChange,
  packages,
  picked,
}: {
  readonly onChange: (picked: readonly number[] | null) => void;
  readonly packages: readonly FormPackage[];
  /** Null = every package. */
  readonly picked: readonly number[] | null;
}) => (
  <div className="grid gap-3 border p-3" data-package-picker>
    <div className="grid gap-1">
      <Label>¿Con qué paquetes se pregunta?</Label>
      <p className="text-muted-foreground text-xs">
        Por ejemplo, «¿Estudio o exterior?» solo con los paquetes que incluyen
        uno de los dos.
      </p>
    </div>
    <div className="flex flex-wrap gap-2">
      {(
        [
          [ALL_PACKAGES, "Con todos"],
          [SOME_PACKAGES, "Solo con algunos"],
        ] as const
      ).map(([value, text]) => {
        const selected = (picked === null) === (value === ALL_PACKAGES);

        return (
          <button
            aria-pressed={selected}
            className={cn(
              tab,
              selected
                ? "border-signal-ink bg-signal/10 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
            key={value}
            onClick={() => {
              if (!selected) {
                onChange(value === ALL_PACKAGES ? null : []);
              }
            }}
            type="button"
          >
            {text}
          </button>
        );
      })}
    </div>
    {picked === null ? null : (
      <div className="grid gap-2">
        {packages.map((pkg) => {
          const id = `question-package-${pkg.id}`;
          const checked = picked.includes(pkg.id);

          return (
            <div className="flex items-start gap-2" key={pkg.id}>
              <Checkbox
                checked={checked}
                className="mt-0.5"
                id={id}
                onCheckedChange={() =>
                  onChange(
                    checked
                      ? picked.filter((other) => other !== pkg.id)
                      : [...picked, pkg.id]
                  )
                }
              />
              <label className="cursor-pointer text-sm" htmlFor={id}>
                {pkg.label}
                {pkg.active ? null : (
                  <span className="ml-2 text-muted-foreground text-xs">
                    (desactivado)
                  </span>
                )}
              </label>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

const QuestionDialog = ({
  onClose,
  state,
}: {
  readonly onClose: () => void;
  readonly state: QuestionDialogState;
}) => {
  const { pending, run } = useRun();
  const { question } = state;
  const [label, setLabel] = useState(question?.label ?? "");
  const [kind, setKind] = useState<QuestionKind>(question?.kind ?? "text");
  const [options, setOptions] = useState((question?.options ?? []).join("\n"));
  const [help, setHelp] = useState(question?.help ?? "");
  const [required, setRequired] = useState(question?.required ?? false);
  const [title, setTitle] = useState(question?.role === "title");
  const [fills, setFills] = useState<QuestionFill | null>(
    question?.fills ?? null
  );
  // Only the fills that suit the answer type (text: the name; date: dates).
  const fillOptions = QUESTION_FILLS.filter((fill) => fill.kind === kind);
  const fill = fillOptions.some((option) => option.id === fills) ? fills : null;
  const [packageIds, setPackageIds] = useState<readonly number[] | null>(
    question?.packageIds ?? null
  );
  // The type's active packages, plus any deactivated one already picked.
  const packages = (state.type?.packages ?? []).filter(
    (pkg) => pkg.active || question?.packageIds?.includes(pkg.id)
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();

    if (packageIds !== null && packageIds.length === 0) {
      toast.error("Marca al menos un paquete, o elige «Con todos».");
      return;
    }

    run(
      () =>
        saveBookingQuestion({
          id: question?.id,
          sessionTypeId: state.sessionTypeId,
          label,
          help,
          kind,
          options: parseOptions(options),
          required,
          title: title && kind === "text",
          fills: fill,
          packageIds: packageIds ? [...packageIds] : [],
        }),
      question ? "Pregunta guardada" : "Pregunta añadida",
      onClose
    );
  };

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Field htmlFor="question-label" label="Pregunta">
        <Input
          autoFocus
          id="question-label"
          maxLength={MAX_QUESTION_LABEL}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="¿Cómo se llama el niño o la niña?"
          value={label}
        />
      </Field>
      <Field htmlFor="question-kind" label="Tipo de respuesta">
        <Select
          onValueChange={(value) => {
            if (isQuestionKind(value)) {
              setKind(value);
            }
          }}
          value={kind}
        >
          <SelectTrigger className="w-full" id="question-kind">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {QUESTION_KINDS.map((option) => (
              <SelectItem key={option} value={option}>
                {QUESTION_KIND_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {hasOptions(kind) ? (
        <Field
          hint="Una por línea."
          htmlFor="question-options"
          label="Opciones"
        >
          <Textarea
            id="question-options"
            onChange={(event) => setOptions(event.target.value)}
            placeholder={"Estudio\nExterior"}
            rows={4}
            value={options}
          />
        </Field>
      ) : null}
      <Field
        hint={
          kind === "consent"
            ? "Por ejemplo, tu política de cancelación. El cliente tiene que marcar la casilla para reservar."
            : "Opcional. Un ejemplo o una aclaración bajo la pregunta."
        }
        htmlFor="question-help"
        label={kind === "consent" ? "Texto que acepta" : "Ayuda"}
      >
        <Textarea
          id="question-help"
          maxLength={MAX_QUESTION_HELP}
          onChange={(event) => setHelp(event.target.value)}
          rows={kind === "consent" ? 6 : 2}
          value={help}
        />
      </Field>
      {packages.length > 1 || packageIds !== null ? (
        <PackagePicker
          onChange={setPackageIds}
          packages={packages}
          picked={packageIds}
        />
      ) : null}
      {kind === "consent" ? null : (
        <div className="flex items-center justify-between gap-4 border p-3">
          <Label htmlFor="question-required">Obligatoria</Label>
          <Switch
            checked={required}
            id="question-required"
            onCheckedChange={setRequired}
          />
        </div>
      )}
      {kind === "text" ? (
        <div className="flex items-start justify-between gap-4 border p-3">
          <div className="grid gap-1">
            <Label htmlFor="question-title">Da el título de la tarjeta</Label>
            <p className="text-muted-foreground text-xs">
              La tarjeta se llamará «respuesta · tipo de sesión» (por ejemplo,
              «Mateo · Smash Cake»). Sin ella, lleva el nombre del cliente.
            </p>
          </div>
          <Switch
            checked={title}
            id="question-title"
            onCheckedChange={setTitle}
          />
        </div>
      ) : null}
      {fillOptions.length > 0 ? (
        <Field
          hint="La reserva la guarda sola en «Fechas importantes» del cliente: con ella salen las automatizaciones de Marketing (meses, cumpleaños, fecha de parto)."
          htmlFor="question-fills"
          label="Guardar en la ficha del cliente"
        >
          <Select
            onValueChange={(value) =>
              setFills(isQuestionFill(value) ? value : null)
            }
            value={fill ?? "none"}
          >
            <SelectTrigger className="w-full" id="question-fills">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No, solo en la tarjeta</SelectItem>
              {fillOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}
      <Button className="w-fit" disabled={pending} type="submit">
        {question ? "Guardar" : "Añadir"}
      </Button>
    </form>
  );
};

const QuestionRow = ({
  dragging,
  onEdit,
  packages,
  provided,
  question,
}: {
  readonly dragging: boolean;
  readonly onEdit: () => void;
  /** The list's packages, to name the ones the question depends on. */
  readonly packages: readonly FormPackage[];
  readonly provided: DraggableProvided;
  readonly question: BookingQuestion;
}) => {
  const onlyWith = question.packageIds
    ? packages.filter((pkg) => question.packageIds?.includes(pkg.id))
    : null;
  const { pending, run } = useRun();

  return (
    // Spacing as padding, not gap: the library measures each item to make
    // room while dragging.
    <li
      ref={provided.innerRef}
      {...provided.draggableProps}
      className="list-none pb-2"
    >
      <div
        className={cn(
          "flex items-start gap-2 border bg-card py-3 pr-3 pl-1",
          dragging &&
            "border-signal-ink/60 shadow-[0_0_0_1px_var(--signal),0_12px_24px_-12px_var(--glow)]"
        )}
      >
        {/* dragHandleProps adds role="button", tabIndex and keyboard dragging
          (space to lift, arrows to move, space to drop); touch works too. */}
        <span
          {...provided.dragHandleProps}
          className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground hover:text-foreground active:cursor-grabbing"
        >
          <GripVerticalIcon aria-hidden className="size-4" />
          <span className="sr-only">Arrastrar «{question.label}»</span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-medium text-sm">{question.label}</p>
          <p className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
            <span>{QUESTION_KIND_LABELS[question.kind]}</span>
            <span>{question.required ? "Obligatoria" : "Opcional"}</span>
            {question.role === "title" ? (
              <span className="text-signal-ink">Título de la tarjeta</span>
            ) : null}
            {question.fills ? (
              <span className="text-signal-ink" data-question-fills>
                Ficha:{" "}
                {QUESTION_FILLS.find((entry) => entry.id === question.fills)
                  ?.label ?? ""}
              </span>
            ) : null}
          </p>
          {question.options ? (
            <p className="text-muted-foreground text-xs">
              {question.options.join(" · ")}
            </p>
          ) : null}
          {onlyWith ? (
            <p className="text-signal-ink text-xs" data-only-with>
              Solo con:{" "}
              {onlyWith.length > 0
                ? onlyWith.map((pkg) => pkg.label).join(" · ")
                : "paquetes que ya no existen (no se pregunta)"}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center">
          <Button
            aria-label={`Editar «${question.label}»`}
            className="size-7"
            onClick={onEdit}
            size="icon"
            variant="ghost"
          >
            <PencilIcon className="size-4" />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                aria-label={`Quitar «${question.label}»`}
                className="size-7"
                disabled={pending}
                size="icon"
                variant="ghost"
              >
                <XIcon className="size-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Quitar esta pregunta?</AlertDialogTitle>
                <AlertDialogDescription>
                  «{question.label}» deja de preguntarse. Las reservas que ya la
                  respondieron conservan la respuesta en sus notas.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    run(
                      () => removeBookingQuestion(question.id),
                      "Pregunta quitada"
                    )
                  }
                >
                  Quitar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </li>
  );
};

const listIntro = (type: FormSessionType | undefined) => {
  if (!type) {
    return "Se preguntan con cualquier tipo de sesión, después de las propias de cada tipo.";
  }

  if (!type.active) {
    return `«${type.name}» está desactivado en Ofertas: no sale en el formulario. Sus preguntas se guardan para cuando lo actives.`;
  }

  return type.packages.every((pkg) => !pkg.active)
    ? `Se preguntan solo a quien elige «${type.name}». Este tipo no tiene paquetes en Ofertas: se reserva sin elegir paquete.`
    : `Se preguntan solo a quien elige «${type.name}», después de elegir el paquete.`;
};

const Questions = ({
  form,
  types,
}: {
  readonly form: StudioBookingForm;
  readonly types: readonly FormSessionType[];
}) => {
  const { pending, run } = useRun();
  const [list, setList] = useState<string>(() => {
    const first = activeTypes(types)[0] ?? types[0];
    return first ? String(first.id) : COMMON;
  });
  const [dialog, setDialog] = useState<QuestionDialogState | null>(null);
  const sessionTypeId = list === COMMON ? null : Number(list);
  const type = types.find((t) => t.id === sessionTypeId);
  const { own, common } = questionsFor(form.questions, sessionTypeId);
  const saved = sessionTypeId === null ? common : own;
  // The new order shows at once; the page data catches up after saving.
  const [shown, setShown] = useOptimistic(saved);
  const [, startReorder] = useTransition();

  const onDragEnd = ({ source, destination }: DropResult) => {
    if (!destination || destination.index === source.index) {
      return;
    }

    const next = [...shown];
    const [moved] = next.splice(source.index, 1);

    if (!moved) {
      return;
    }

    next.splice(destination.index, 0, moved);
    startReorder(async () => {
      setShown(next);
      const result = await reorderBookingQuestions({
        sessionTypeId,
        questionIds: next.map((question) => question.id),
      });

      if ("error" in result) {
        toast.error(result.error);
      }
    });
  };

  const suggest = () =>
    run(async () => {
      const result = await addSuggestedQuestions(sessionTypeId);

      if ("ok" in result) {
        toast.success(
          result.added
            ? `${result.added === 1 ? "Añadida 1 pregunta sugerida" : `Añadidas ${result.added} preguntas sugeridas`}`
            : "Ya tienes todas las preguntas sugeridas para esta lista"
        );
      }

      return result;
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {types.map((option) => (
          <button
            className={cn(
              tab,
              list === String(option.id)
                ? "border-signal-ink bg-signal/10 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
            key={option.id}
            onClick={() => setList(String(option.id))}
            type="button"
          >
            {option.active ? option.name : `${option.name} · desactivado`}
          </button>
        ))}
        <button
          className={cn(
            tab,
            list === COMMON
              ? "border-signal-ink bg-signal/10 text-foreground"
              : "border-border text-muted-foreground hover:text-foreground"
          )}
          onClick={() => setList(COMMON)}
          type="button"
        >
          Para todas las sesiones
        </button>
      </div>
      <p className="text-muted-foreground text-sm">
        {listIntro(type)}
        {shown.length > 1
          ? " Arrastra los puntitos para cambiar el orden."
          : ""}
      </p>
      {shown.length === 0 ? (
        <p className="border border-dashed p-4 text-muted-foreground text-sm">
          Sin preguntas en esta lista.
        </p>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId={`questions-${list}`}>
            {(droppable) => (
              <ol
                className="flex flex-col"
                ref={droppable.innerRef}
                {...droppable.droppableProps}
              >
                {shown.map((question, index) => (
                  <Draggable
                    draggableId={String(question.id)}
                    index={index}
                    key={question.id}
                  >
                    {(draggable, snapshot) => (
                      <QuestionRow
                        dragging={snapshot.isDragging}
                        onEdit={() =>
                          setDialog({
                            question,
                            sessionTypeId,
                            type: type ?? null,
                          })
                        }
                        packages={type?.packages ?? []}
                        provided={draggable}
                        question={question}
                      />
                    )}
                  </Draggable>
                ))}
                {droppable.placeholder}
              </ol>
            )}
          </Droppable>
        </DragDropContext>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() =>
            setDialog({ question: null, sessionTypeId, type: type ?? null })
          }
          size="sm"
        >
          <PlusIcon />
          Añadir pregunta
        </Button>
        <Button
          disabled={pending}
          onClick={suggest}
          size="sm"
          variant="outline"
        >
          <SparklesIcon />
          Añadir sugeridas
        </Button>
      </div>
      <Dialog
        onOpenChange={(open) => !open && setDialog(null)}
        open={dialog !== null}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {dialog?.question ? "Editar pregunta" : "Nueva pregunta"}
            </DialogTitle>
            <DialogDescription>
              {type ? `Para «${type.name}».` : "Para todas las sesiones."}
            </DialogDescription>
          </DialogHeader>
          {dialog ? (
            <QuestionDialog
              key={dialog.question?.id ?? "new"}
              onClose={() => setDialog(null)}
              state={dialog}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

// --- Appearance ------------------------------------------------------------------------------

/**
 * The form's own cover photo, and a sketch of how it looks with the studio's
 * logo and colour (those belong to the studio: Ajustes → Marca).
 */
const Appearance = ({
  brand,
  form,
}: {
  readonly brand: PreviewBrand;
  readonly form: StudioBookingForm;
}) => (
  <div className="grid gap-6 md:grid-cols-[minmax(0,26rem)_minmax(0,20rem)] md:gap-10">
    <div className="grid content-start gap-4">
      <BrandImageField
        hint="Una foto horizontal de tu trabajo. Sale arriba del primer paso y como imagen al compartir el enlace por WhatsApp o Instagram."
        kind="cover"
        label="Foto de portada"
        onRemove={() => removeFormCover(form.id)}
        onUpload={(data) => uploadFormCover(form.id, data)}
        url={form.coverUrl}
      />
      <p className="text-muted-foreground text-sm">
        El logo y el color son de tu estudio (también salen en la galería y en
        los correos):{" "}
        <Link
          className="text-signal-ink underline underline-offset-2"
          href="/ajustes/marca"
        >
          cambiar logo o color
        </Link>
        .
      </p>
    </div>
    <FormPreview
      brand={brand}
      coverUrl={form.coverUrl}
      label="Así lo verán tus clientes"
      title={form.title}
    />
  </div>
);

// --- Page body ------------------------------------------------------------------------------

export const BookingFormEditor = ({
  appUrl,
  boards,
  brand,
  calendar,
  deposit,
  form,
  types,
}: {
  readonly appUrl: string;
  /** The Agenda module is on: the form can ask for a date and time. */
  readonly calendar: boolean;
  readonly deposit: DepositReadiness | null;
  /** Studio logo and colour, for the appearance sketch. */
  readonly brand: PreviewBrand;
  readonly boards: readonly FormBoard[];
  readonly form: StudioBookingForm | null;
  readonly types: readonly FormSessionType[];
}) => {
  if (!form) {
    return <CreateForm types={types} />;
  }

  return (
    <div className="grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Panel className="flex flex-col gap-4 p-6" data-tour="form-settings">
        <h2 className={sectionTitle}>Enlace y destino</h2>
        <FormSettings
          appUrl={appUrl}
          boards={boards}
          calendar={calendar}
          deposit={deposit}
          form={form}
        />
      </Panel>
      {/* No backdrop blur here: it would make the dragged card position
          itself against the panel instead of the screen. */}
      <Panel
        className="flex flex-col gap-4 overflow-visible p-6 backdrop-blur-none"
        data-tour="form-questions"
      >
        <h2 className={sectionTitle}>Preguntas</h2>
        <p className="text-muted-foreground text-sm">
          Siempre se pide nombre, WhatsApp y correo. La sesión, los paquetes y
          los extras salen de tus{" "}
          <Link
            className="underline underline-offset-2"
            href="/ajustes/ofertas"
          >
            ofertas
          </Link>
          .
        </p>
        {activeTypes(types).length === 0 ? (
          <p className="text-flare text-sm">
            Aún no tienes tipos de sesión en Ofertas: sin ellos no se puede
            reservar.
          </p>
        ) : null}
        <Questions form={form} types={types} />
      </Panel>
      <Panel
        className="flex flex-col gap-4 p-6 lg:col-span-2"
        data-tour="form-share"
      >
        <h2 className={sectionTitle}>Compartir</h2>
        <ShareForm
          appUrl={appUrl}
          enabled={form.enabled}
          slug={form.slug}
          title={`${form.title} · ${brand.studioName}`}
        />
      </Panel>
      <Panel
        className="flex flex-col gap-4 p-6 lg:col-span-2"
        data-tour="form-appearance"
      >
        <h2 className={sectionTitle}>Apariencia</h2>
        <Appearance brand={brand} form={form} />
      </Panel>
    </div>
  );
};
