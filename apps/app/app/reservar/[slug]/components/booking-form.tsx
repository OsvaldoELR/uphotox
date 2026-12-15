"use client";

import { Turnstile } from "@repo/design-system/components/turnstile";
import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { CalendarDaysIcon, CheckIcon, ChevronLeftIcon } from "lucide-react";
import Image from "next/image";
import {
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  type BookingSlotsResult,
  loadBookingSlots,
  submitBooking,
} from "@/app/actions/booking";
import { StudioMark } from "@/components/studio-brand";
import {
  type Answer,
  type Answers,
  answersProblems,
  askedQuestions,
  type BookingQuestion,
  bookingWhatsappMessage,
  contactProblems,
  sessionProblems,
  typeExtras,
  typePackages,
} from "@/lib/booking";
import { EMBED_MESSAGES } from "@/lib/booking-share";
import { longDay, timeText } from "@/lib/calendar";
import {
  type Catalog,
  type CatalogExtra,
  type CatalogPackage,
  choiceTotal,
} from "@/lib/catalog";
import { addDays, dayKey } from "@/lib/dates";
import { formatMoney } from "@/lib/gallery";
import { productName } from "@/lib/gallery-products";
import { whatsappUrl } from "@/lib/whatsapp";

export interface BookingFormData {
  /** Studio logo and cover photo (Ajustes → Marca); its colour is a page stylesheet. */
  readonly brand: {
    readonly coverUrl: string | null;
    readonly logoUrl: string | null;
  };
  readonly catalog: Catalog;
  readonly countryCode: string;
  readonly emailRequired: boolean;
  readonly intro: string | null;
  readonly questions: readonly BookingQuestion[];
  /** «Fecha y hora»: off, a free time (direct) or a proposed one (request). */
  readonly schedule: "off" | "direct" | "request";
  readonly slug: string;
  readonly studioName: string;
  readonly studioWhatsapp: string | null;
  readonly thanks: string | null;
  readonly timeZone: string;
  readonly title: string;
  /** Today in the studio's zone (from the server). */
  readonly today: string;
}

type Step = "session" | "package" | "date" | "details" | "contact";
type Problems = Record<string, string>;

const STEP_NAMES: Record<Step, string> = {
  session: "Tu sesión",
  package: "Paquete",
  date: "Fecha y hora",
  details: "Detalles",
  contact: "Tus datos",
};

const NAME_SPLIT = /\s+/;
const SPACE_RUN = /\s+/g;
const OFFLINE =
  "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo en un momento.";

const fieldLabel =
  "font-mono font-semibold text-[11px] text-muted-foreground uppercase tracking-[0.16em]";

const optionClass = (selected: boolean) =>
  cn(
    "flex w-full items-start gap-3 border p-4 text-left transition-colors",
    selected
      ? "border-signal-ink bg-signal/10"
      : "border-border bg-background hover:border-signal-ink/60"
  );

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** Which step shows a problem the server found. */
const stepOf = (key: string): Step => {
  if (key === "sessionType") {
    return "session";
  }

  if (key === "package" || key === "extras") {
    return "package";
  }

  if (key === "slot") {
    return "date";
  }

  return key.startsWith("q") ? "details" : "contact";
};

const Problem = ({ text }: { readonly text: string | undefined }) =>
  text ? (
    <p className="text-destructive text-xs" role="alert">
      {text}
    </p>
  ) : null;

const Mark = ({ selected }: { readonly selected: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "mt-0.5 grid size-5 shrink-0 place-content-center border",
      selected
        ? "border-signal-ink bg-signal text-foreground"
        : "border-border bg-field"
    )}
  >
    {selected ? <CheckIcon className="size-3.5" /> : null}
  </span>
);

// --- Steps ------------------------------------------------------------------------------

const SessionStep = ({
  catalog,
  onPick,
  problems,
  selected,
}: {
  readonly catalog: Catalog;
  readonly onPick: (sessionTypeId: number) => void;
  readonly problems: Problems;
  readonly selected: number | null;
}) => (
  <fieldset className="flex flex-col gap-3">
    <legend className="mb-3 font-bold font-mono text-lg uppercase tracking-wide">
      ¿Qué sesión quieres?
    </legend>
    {catalog.sessionTypes.map((type) => {
      const packages = typePackages(catalog, type.id);
      const from = packages[0]?.price;
      const picked = selected === type.id;

      return (
        <button
          aria-pressed={picked}
          className={optionClass(picked)}
          data-session-type={type.id}
          key={type.id}
          onClick={() => onPick(type.id)}
          type="button"
        >
          <Mark selected={picked} />
          <span className="flex min-w-0 flex-1 flex-col gap-3">
            <span className="flex items-center gap-3">
              {type.photoUrl ? (
                <Image
                  alt=""
                  className="aspect-[3/2] w-24 shrink-0 border object-cover sm:w-32"
                  crossOrigin="anonymous"
                  data-session-photo
                  height={85}
                  src={type.photoUrl}
                  unoptimized
                  width={128}
                />
              ) : null}
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold">{type.name}</span>
                {from === undefined ? null : (
                  <span className="text-muted-foreground text-sm">
                    {packages.length === 1
                      ? formatMoney(from)
                      : `Desde ${formatMoney(from)}`}
                  </span>
                )}
              </span>
            </span>
            {/* The type's own text (what it includes, a promo) once chosen. */}
            {picked && type.description ? (
              <span
                className="whitespace-pre-line border-border border-t pt-3 text-muted-foreground text-sm"
                data-session-description
              >
                {type.description}
              </span>
            ) : null}
          </span>
        </button>
      );
    })}
    <Problem text={problems.sessionType} />
  </fieldset>
);

const PackageOption = ({
  onPick,
  pkg,
  selected,
}: {
  readonly onPick: () => void;
  readonly pkg: CatalogPackage;
  readonly selected: boolean;
}) => (
  <button
    aria-pressed={selected}
    className={optionClass(selected)}
    onClick={onPick}
    type="button"
  >
    <Mark selected={selected} />
    <span className="flex flex-1 flex-col gap-1">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-semibold">{pkg.name}</span>
        <span className="font-bold font-mono tabular-nums">
          {formatMoney(pkg.price)}
        </span>
      </span>
      <span className="font-mono text-[11px] text-signal-ink uppercase tracking-[0.12em]">
        {[
          pkg.photoCount === null
            ? "Fotos sin límite"
            : plural(pkg.photoCount, "foto", "fotos"),
          ...pkg.products.map(productName),
        ].join(" · ")}
      </span>
      {pkg.description ? (
        <span className="whitespace-pre-line text-muted-foreground text-sm">
          {pkg.description}
        </span>
      ) : null}
    </span>
  </button>
);

const PackageStep = ({
  extraIds,
  extras,
  onPackage,
  onToggleExtra,
  packageId,
  packages,
  problems,
}: {
  readonly extraIds: readonly number[];
  readonly extras: readonly CatalogExtra[];
  readonly onPackage: (packageId: number) => void;
  readonly onToggleExtra: (extraId: number) => void;
  readonly packageId: number | null;
  readonly packages: readonly CatalogPackage[];
  readonly problems: Problems;
}) => {
  const pkg = packages.find((p) => p.id === packageId) ?? null;
  const total = choiceTotal(
    pkg,
    extras.filter((extra) => extraIds.includes(extra.id))
  );

  return (
    <div className="flex flex-col gap-8">
      {packages.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-bold font-mono text-lg uppercase tracking-wide">
            Elige tu paquete
          </legend>
          {packages.map((option) => (
            <PackageOption
              key={option.id}
              onPick={() => onPackage(option.id)}
              pkg={option}
              selected={option.id === packageId}
            />
          ))}
          <Problem text={problems.package} />
        </fieldset>
      ) : null}
      {extras.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-bold font-mono text-sm uppercase tracking-[0.12em]">
            Extras (opcional)
          </legend>
          {extras.map((extra) => {
            const checked = extraIds.includes(extra.id);
            const id = `extra-${extra.id}`;

            return (
              <div className={optionClass(checked)} key={extra.id}>
                <Checkbox
                  checked={checked}
                  className="mt-0.5"
                  id={id}
                  onCheckedChange={() => onToggleExtra(extra.id)}
                />
                <label
                  className="flex flex-1 cursor-pointer justify-between gap-3 text-sm"
                  htmlFor={id}
                >
                  <span>{extra.name}</span>
                  <span className="font-mono tabular-nums">
                    +{formatMoney(extra.price)}
                  </span>
                </label>
              </div>
            );
          })}
          <Problem text={problems.extras} />
        </fieldset>
      ) : null}
      {total === null ? null : (
        <p className="flex items-baseline justify-between border-border border-t pt-4 font-mono uppercase tracking-[0.12em]">
          <span className="text-muted-foreground text-xs">Total</span>
          <span className="font-bold text-lg tabular-nums">
            {formatMoney(total)}
          </span>
        </p>
      )}
    </div>
  );
};

const ChoiceField = ({
  multiple,
  onChange,
  options,
  value,
}: {
  readonly multiple: boolean;
  readonly onChange: (value: Answer) => void;
  readonly options: readonly string[];
  readonly value: Answer | undefined;
}) => {
  const picked = new Set(
    Array.isArray(value) ? value : [typeof value === "string" ? value : ""]
  );

  const toggle = (option: string) => {
    if (!multiple) {
      onChange(option);
      return;
    }

    const next = new Set(picked);
    next.delete("");

    if (next.has(option)) {
      next.delete(option);
    } else {
      next.add(option);
    }

    // Keep the studio's order.
    onChange(options.filter((o) => next.has(o)));
  };

  return (
    <div className="flex flex-col gap-2">
      {options.map((option) => (
        <button
          aria-pressed={picked.has(option)}
          className={cn(optionClass(picked.has(option)), "p-3")}
          key={option}
          onClick={() => toggle(option)}
          type="button"
        >
          <Mark selected={picked.has(option)} />
          <span>{option}</span>
        </button>
      ))}
    </div>
  );
};

const YesNoField = ({
  onChange,
  value,
}: {
  readonly onChange: (value: Answer) => void;
  readonly value: Answer | undefined;
}) => (
  <div className="grid grid-cols-2 gap-2">
    {(
      [
        ["yes", "Sí"],
        ["no", "No"],
      ] as const
    ).map(([key, text]) => (
      <button
        aria-pressed={value === key}
        className={cn(optionClass(value === key), "justify-center p-3")}
        key={key}
        onClick={() => onChange(key)}
        type="button"
      >
        {text}
      </button>
    ))}
  </div>
);

const QuestionInput = ({
  id,
  onChange,
  question,
  value,
}: {
  readonly id: string;
  readonly onChange: (value: Answer) => void;
  readonly question: BookingQuestion;
  readonly value: Answer | undefined;
}) => {
  const text = typeof value === "string" ? value : "";

  switch (question.kind) {
    case "long_text":
      return (
        <Textarea
          id={id}
          maxLength={2000}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
          value={text}
        />
      );
    case "number":
      return (
        <Input
          id={id}
          inputMode="decimal"
          onChange={(event) => onChange(event.target.value)}
          value={text}
        />
      );
    case "date":
      return (
        <Input
          id={id}
          onChange={(event) => onChange(event.target.value)}
          type="date"
          value={text}
        />
      );
    case "choice":
    case "multi":
      return (
        <ChoiceField
          multiple={question.kind === "multi"}
          onChange={onChange}
          options={question.options ?? []}
          value={value}
        />
      );
    case "yes_no":
      return <YesNoField onChange={onChange} value={value} />;
    default:
      return (
        <Input
          id={id}
          maxLength={200}
          onChange={(event) => onChange(event.target.value)}
          value={text}
        />
      );
  }
};

const QuestionField = ({
  onChange,
  problem,
  question,
  value,
}: {
  readonly onChange: (value: Answer) => void;
  readonly problem: string | undefined;
  readonly question: BookingQuestion;
  readonly value: Answer | undefined;
}) => {
  const id = `q-${question.id}`;

  if (question.kind === "consent") {
    return (
      <div className="flex flex-col gap-2">
        {/* The conditions come first: the client reads them, then accepts. */}
        {question.help ? (
          <p
            className="whitespace-pre-line text-muted-foreground text-sm leading-relaxed"
            data-consent-text
          >
            {question.help}
          </p>
        ) : null}
        <div className={optionClass(value === true)}>
          <Checkbox
            checked={value === true}
            className="mt-0.5"
            id={id}
            onCheckedChange={(checked) => onChange(checked === true)}
          />
          <label
            className="flex-1 cursor-pointer text-sm leading-relaxed"
            htmlFor={id}
          >
            {question.label}
          </label>
        </div>
        <Problem text={problem} />
      </div>
    );
  }

  const labelled = question.kind !== "choice" && question.kind !== "multi";

  return (
    <div className="flex flex-col gap-2">
      {labelled ? (
        <label className="font-medium text-sm leading-snug" htmlFor={id}>
          {question.label}
          {question.required ? null : (
            <span className="font-normal text-muted-foreground">
              {" "}
              (opcional)
            </span>
          )}
        </label>
      ) : (
        <p className="font-medium text-sm leading-snug">
          {question.label}
          {question.required ? null : (
            <span className="font-normal text-muted-foreground">
              {" "}
              (opcional)
            </span>
          )}
          {question.kind === "multi" ? (
            <span className="font-normal text-muted-foreground">
              {" "}
              · puedes elegir varias
            </span>
          ) : null}
        </p>
      )}
      {question.help ? (
        <p className="whitespace-pre-line text-muted-foreground text-xs">
          {question.help}
        </p>
      ) : null}
      <QuestionInput
        id={id}
        onChange={onChange}
        question={question}
        value={value}
      />
      <Problem text={problem} />
    </div>
  );
};

const DetailsStep = ({
  answers,
  onAnswer,
  problems,
  questions,
}: {
  readonly answers: Answers;
  readonly onAnswer: (questionId: number, value: Answer) => void;
  readonly problems: Problems;
  readonly questions: readonly BookingQuestion[];
}) => (
  <div className="flex flex-col gap-6">
    <h2 className="font-bold font-mono text-lg uppercase tracking-wide">
      Cuéntanos un poco más
    </h2>
    {questions.map((question) => (
      <QuestionField
        key={question.id}
        onChange={(value) => onAnswer(question.id, value)}
        problem={problems[`q${question.id}`]}
        question={question}
        value={answers[question.id]}
      />
    ))}
  </div>
);

interface Contact {
  readonly email: string;
  readonly name: string;
  readonly phone: string;
}

const ContactStep = ({
  contact,
  emailRequired,
  onChange,
  problems,
}: {
  readonly contact: Contact;
  readonly emailRequired: boolean;
  readonly onChange: (field: keyof Contact, value: string) => void;
  readonly problems: Problems;
}) => (
  <div className="flex flex-col gap-5">
    <h2 className="font-bold font-mono text-lg uppercase tracking-wide">
      Tus datos
    </h2>
    <div className="flex flex-col gap-2">
      <Label className={fieldLabel} htmlFor="booking-name">
        Tu nombre
      </Label>
      <Input
        autoComplete="name"
        id="booking-name"
        maxLength={120}
        onChange={(event) => onChange("name", event.target.value)}
        value={contact.name}
      />
      <Problem text={problems.name} />
    </div>
    <div className="flex flex-col gap-2">
      <Label className={fieldLabel} htmlFor="booking-phone">
        WhatsApp
      </Label>
      <Input
        autoComplete="tel"
        id="booking-phone"
        inputMode="tel"
        maxLength={40}
        onChange={(event) => onChange("phone", event.target.value)}
        placeholder="786 555 1234"
        type="tel"
        value={contact.phone}
      />
      <p className="text-muted-foreground text-xs">
        Por aquí te confirmamos la fecha. Si tu número no es de aquí, escríbelo
        con el código de país.
      </p>
      <Problem text={problems.phone} />
    </div>
    <div className="flex flex-col gap-2">
      <Label className={fieldLabel} htmlFor="booking-email">
        Correo{emailRequired ? "" : " (opcional)"}
      </Label>
      <Input
        autoComplete="email"
        id="booking-email"
        inputMode="email"
        maxLength={254}
        onChange={(event) => onChange("email", event.target.value)}
        type="email"
        value={contact.email}
      />
      <Problem text={problems.email} />
    </div>
  </div>
);

// --- Date and time -------------------------------------------------------------------------

/** Days of free times asked for at a time (lib/booking-slots.ts). */
const SLOT_PAGE_DAYS = 14;

type SlotDays = readonly {
  readonly day: string;
  readonly starts: readonly number[];
}[];

/** «sábado, 20 de diciembre · 10:00». */
const slotText = (start: number, timeZone: string) =>
  `${longDay(dayKey(start, timeZone))} · ${timeText(start, timeZone)}`;

const DateStep = ({
  form,
  onPick,
  problems,
  selected,
  sessionTypeId,
}: {
  readonly form: BookingFormData;
  readonly onPick: (start: number) => void;
  readonly problems: Problems;
  readonly selected: number | null;
  readonly sessionTypeId: number | null;
}) => {
  const [days, setDays] = useState<SlotDays>([]);
  const [next, setNext] = useState(form.today);
  const [mini, setMini] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();

  const load = (from: string, append: boolean) => {
    if (!sessionTypeId) {
      return;
    }
    startLoading(async () => {
      let result: BookingSlotsResult;
      try {
        result = await loadBookingSlots({
          slug: form.slug,
          sessionTypeId,
          from,
        });
      } catch {
        result = { error: OFFLINE };
      }
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setError(null);
      setMini(result.mini);
      setDays((current) =>
        append ? [...current, ...result.days] : result.days
      );
      setNext(addDays(from, SLOT_PAGE_DAYS));
    });
  };

  // A new session type: its own times, from today.
  // biome-ignore lint/correctness/useExhaustiveDependencies: load only when the type changes.
  useEffect(() => {
    setDays([]);
    load(form.today, false);
  }, [sessionTypeId]);

  return (
    <section className="flex flex-col gap-5" data-booking-step="date">
      <div className="flex flex-col gap-1">
        <h2 className="font-bold font-mono text-lg uppercase tracking-wide">
          {form.schedule === "request"
            ? "¿Qué día y hora prefieres?"
            : "Elige el día y la hora"}
        </h2>
        <p className="text-muted-foreground text-sm">
          {form.schedule === "request"
            ? "Elige la que mejor te venga; el estudio te la confirma."
            : "Son las horas libres del estudio. La tuya queda reservada al enviar."}
        </p>
      </div>
      <Problem text={problems.slot} />
      {error ? <p className="text-destructive text-sm">{error}</p> : null}
      {days.length === 0 && !loading && !error ? (
        <p className="flex items-center gap-2 border border-dashed p-4 text-muted-foreground text-sm">
          <CalendarDaysIcon className="size-4 shrink-0" />
          {mini
            ? "Ya no quedan horas libres para esta sesión."
            : "No quedan horas libres en estas fechas. Mira las siguientes."}
        </p>
      ) : null}
      {days.map((group) => (
        <div
          className="flex flex-col gap-2"
          data-slot-day={group.day}
          key={group.day}
        >
          <h3 className="font-mono font-semibold text-[11px] text-muted-foreground uppercase tracking-[0.16em] first-letter:uppercase">
            {longDay(group.day)}
          </h3>
          <div className="flex flex-wrap gap-2">
            {group.starts.map((start) => {
              const time = timeText(start, form.timeZone);
              return (
                <button
                  aria-pressed={selected === start}
                  className={cn(
                    "min-w-[4.5rem] border px-3 py-2 font-mono text-sm tabular-nums transition-colors",
                    selected === start
                      ? "border-signal-ink bg-signal text-foreground"
                      : "border-border bg-background hover:border-signal-ink/60"
                  )}
                  data-slot={time}
                  key={start}
                  onClick={() => onPick(start)}
                  type="button"
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {loading ? (
        <p className="text-muted-foreground text-sm">Buscando horas libres…</p>
      ) : null}
      {!(mini || loading) && sessionTypeId ? (
        <Button
          className="self-start"
          onClick={() => load(next, true)}
          type="button"
          variant="outline"
        >
          Ver más fechas
        </Button>
      ) : null}
    </section>
  );
};

// --- Thanks ------------------------------------------------------------------------------

/** What the thanks screen says when the studio wrote nothing of its own. */
const thanksText = (
  form: BookingFormData,
  name: string,
  slot: number | null
) => {
  const when = slot
    ? slotText(slot, form.timeZone).replace(" · ", " a las ")
    : null;

  if (when && form.schedule === "direct") {
    return `Gracias, ${name}. Tu sesión queda reservada para el ${when}.`;
  }

  if (when && form.schedule === "request") {
    return `Gracias, ${name}. Te confirmaremos por WhatsApp si te va bien el ${when}.`;
  }

  return `Gracias, ${name}. Te escribiremos por WhatsApp para confirmar la fecha y los detalles de tu sesión.`;
};

/** «sábado, 20 de diciembre · 10:00 (por confirmar)» for the thanks. */
const slotLine = (form: BookingFormData, slot: number | null) => {
  if (!slot) {
    return "";
  }

  const pending = form.schedule === "request" ? " (por confirmar)" : "";
  return `${slotText(slot, form.timeZone)}${pending}`;
};

const Thanks = ({
  embedded,
  form,
  lines,
  name,
  slot,
  whatsapp,
}: {
  readonly embedded: boolean;
  readonly form: BookingFormData;
  readonly lines: readonly string[];
  readonly name: string;
  readonly slot: number | null;
  readonly whatsapp: string | null;
}) => (
  <main
    className={cn(
      "mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-5 px-5 py-12 text-center",
      !embedded && "min-h-dvh"
    )}
  >
    <StudioMark logoUrl={form.brand.logoUrl} studioName={form.studioName} />
    <span className="grid size-14 place-content-center border border-signal-ink bg-signal/15">
      <CheckIcon className="size-7 text-signal-ink" />
    </span>
    <h1 className="font-black font-mono text-2xl uppercase tracking-wide">
      ¡Reserva recibida!
    </h1>
    <p className="max-w-md whitespace-pre-line text-muted-foreground">
      {form.thanks ?? thanksText(form, name, slot)}
    </p>
    {lines.length > 0 ? (
      <ul className="w-full max-w-sm border border-border p-4 text-left text-sm">
        {lines.map((line) => (
          <li className="py-0.5" key={line}>
            {line}
          </li>
        ))}
      </ul>
    ) : null}
    {whatsapp ? (
      <Button asChild>
        <a href={whatsapp} rel="noopener" target="_blank">
          Escribir por WhatsApp
        </a>
      </Button>
    ) : null}
  </main>
);

// --- The form ------------------------------------------------------------------------------

const StepBody = ({
  answers,
  asked,
  catalog,
  contact,
  emailRequired,
  extraIds,
  extras,
  form,
  onAnswer,
  onContact,
  onPackage,
  onPickSlot,
  onPickType,
  onToggleExtra,
  packageId,
  packages,
  problems,
  sessionTypeId,
  slot,
  step,
}: {
  readonly form: BookingFormData;
  readonly onPickSlot: (start: number) => void;
  readonly slot: number | null;
  readonly answers: Answers;
  readonly asked: readonly BookingQuestion[];
  readonly catalog: Catalog;
  readonly contact: Contact;
  readonly emailRequired: boolean;
  readonly extraIds: readonly number[];
  readonly extras: readonly CatalogExtra[];
  readonly onAnswer: (questionId: number, value: Answer) => void;
  readonly onContact: (field: keyof Contact, value: string) => void;
  readonly onPackage: (packageId: number) => void;
  readonly onPickType: (sessionTypeId: number) => void;
  readonly onToggleExtra: (extraId: number) => void;
  readonly packageId: number | null;
  readonly packages: readonly CatalogPackage[];
  readonly problems: Problems;
  readonly sessionTypeId: number | null;
  readonly step: Step;
}) => {
  switch (step) {
    case "session":
      return (
        <SessionStep
          catalog={catalog}
          onPick={onPickType}
          problems={problems}
          selected={sessionTypeId}
        />
      );
    case "package":
      return (
        <PackageStep
          extraIds={extraIds}
          extras={extras}
          onPackage={onPackage}
          onToggleExtra={onToggleExtra}
          packageId={packageId}
          packages={packages}
          problems={problems}
        />
      );
    case "date":
      return (
        <DateStep
          form={form}
          onPick={onPickSlot}
          problems={problems}
          selected={slot}
          sessionTypeId={sessionTypeId}
        />
      );
    case "details":
      return (
        <DetailsStep
          answers={answers}
          onAnswer={onAnswer}
          problems={problems}
          questions={asked}
        />
      );
    default:
      return (
        <ContactStep
          contact={contact}
          emailRequired={emailRequired}
          onChange={onContact}
          problems={problems}
        />
      );
  }
};

const Header = ({
  form,
  step,
  steps,
}: {
  readonly form: BookingFormData;
  readonly step: Step;
  readonly steps: readonly Step[];
}) => (
  <header className="flex flex-col gap-3">
    {/* The cover greets on the first step only: later steps stay compact. */}
    {form.brand.coverUrl && step === "session" ? (
      <Image
        alt=""
        className="-mx-5 -mt-8 mb-2 aspect-[2/1] w-[calc(100%+2.5rem)] max-w-none object-cover sm:mx-0 sm:mt-0 sm:w-full"
        crossOrigin="anonymous"
        data-booking-cover
        height={800}
        loading="eager"
        src={form.brand.coverUrl}
        unoptimized
        width={1600}
      />
    ) : null}
    <StudioMark logoUrl={form.brand.logoUrl} studioName={form.studioName} />
    <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em]">
      {form.title}
    </h1>
    {form.intro && step === "session" ? (
      <p className="whitespace-pre-line text-muted-foreground">{form.intro}</p>
    ) : null}
    <ol aria-label="Pasos" className="mt-2 flex gap-1.5">
      {steps.map((name, index) => (
        <li
          aria-current={name === step ? "step" : undefined}
          className="flex flex-1 flex-col gap-1.5"
          key={name}
        >
          <span
            className={cn(
              "h-1 w-full",
              index <= steps.indexOf(step) ? "bg-signal" : "bg-border"
            )}
          />
          <span
            className={cn(
              "font-mono text-[9px] uppercase tracking-[0.14em]",
              name === step ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {STEP_NAMES[name]}
          </span>
        </li>
      ))}
    </ol>
  </header>
);

const firstName = (name: string) => name.trim().split(NAME_SPLIT)[0] ?? "";

/** Answers as the action takes them (no blanks, plain arrays). */
const payloadAnswers = (answers: Answers) => {
  const payload: Record<string, string | string[] | boolean> = {};

  for (const [key, value] of Object.entries(answers)) {
    if (value !== undefined) {
      payload[key] = Array.isArray(value)
        ? [...value]
        : (value as string | boolean);
    }
  }

  return payload;
};

const submitLabel = (last: boolean, pending: boolean) => {
  if (!last) {
    return "Continuar";
  }

  return pending ? "Enviando…" : "Enviar reserva";
};

/**
 * Inside the studio's website (?embed=1, see lib/booking-share): tells the
 * page around it how tall the form is, so the iframe grows with it, and asks
 * it to bring the form's top into view on each new step. Outside an iframe it
 * just scrolls the page.
 */
const useEmbedFrame = (
  slug: string,
  embedded: boolean
): {
  readonly frame: RefObject<HTMLDivElement | null>;
  readonly toTop: () => void;
} => {
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = frame.current;

    if (!(embedded && element) || window.parent === window) {
      return;
    }

    const report = () =>
      window.parent.postMessage(
        {
          type: EMBED_MESSAGES.height,
          slug,
          height: element.getBoundingClientRect().height,
        },
        "*"
      );
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [embedded, slug]);

  const toTop = () => {
    if (embedded && window.parent !== window) {
      window.parent.postMessage({ type: EMBED_MESSAGES.top, slug }, "*");
      return;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return { frame, toTop };
};

/**
 * The steps of the form. Before a type is chosen, the steps any type may
 * have (the bar does not grow when the client picks one).
 */
const formSteps = (input: {
  readonly asked: number;
  readonly catalog: Catalog;
  readonly chosen: boolean;
  readonly extras: number;
  readonly packages: number;
  readonly questions: number;
  readonly schedule: BookingFormData["schedule"];
}): Step[] => {
  const { catalog, chosen } = input;
  const list: Step[] = ["session"];
  const sells = chosen
    ? input.packages > 0 || input.extras > 0
    : catalog.packages.length > 0 || catalog.extras.length > 0;

  if (sells) {
    list.push("package");
  }

  if (input.schedule !== "off") {
    list.push("date");
  }

  if (chosen ? input.asked > 0 : input.questions > 0) {
    list.push("details");
  }

  list.push("contact");
  return list;
};

export const BookingFormView = ({
  embedded,
  form,
  preview,
  turnstileSiteKey,
}: {
  /** Inside the studio's website (an iframe): no fixed footer, no full height. */
  readonly embedded: boolean;
  readonly form: BookingFormData;
  readonly preview: boolean;
  readonly turnstileSiteKey: string | null;
}) => {
  const { catalog } = form;
  const [submissionId] = useState(() => crypto.randomUUID());
  const [startedAt] = useState(() => Date.now());
  const [step, setStep] = useState<Step>("session");
  const [sessionTypeId, setSessionTypeId] = useState<number | null>(null);
  const [packageId, setPackageId] = useState<number | null>(null);
  const [extraIds, setExtraIds] = useState<readonly number[]>([]);
  const [slot, setSlot] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [contact, setContact] = useState<Contact>({
    name: "",
    phone: "",
    email: "",
  });
  const [website, setWebsite] = useState("");
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const { frame, toTop } = useEmbedFrame(form.slug, embedded);

  const packages = useMemo(
    () => typePackages(catalog, sessionTypeId),
    [catalog, sessionTypeId]
  );
  const extras = useMemo(
    () => typeExtras(catalog, sessionTypeId),
    [catalog, sessionTypeId]
  );
  // Some questions depend on the package («¿estudio o exterior?»).
  const asked = useMemo(
    () => askedQuestions(form.questions, sessionTypeId, packageId),
    [form.questions, sessionTypeId, packageId]
  );
  const steps = useMemo(
    () =>
      formSteps({
        asked: asked.length,
        catalog,
        chosen: sessionTypeId !== null,
        extras: extras.length,
        packages: packages.length,
        questions: form.questions.length,
        schedule: form.schedule,
      }),
    [
      sessionTypeId,
      packages,
      extras,
      asked,
      catalog,
      form.questions,
      form.schedule,
    ]
  );

  /** Hides a field's problem as soon as it is answered again. */
  const clearProblem = (key: string) =>
    setProblems((current) => {
      if (!(key in current)) {
        return current;
      }

      const { [key]: _gone, ...rest } = current;
      return rest;
    });

  const index = steps.indexOf(step);
  const type = catalog.sessionTypes.find((t) => t.id === sessionTypeId);
  const pkg = packages.find((p) => p.id === packageId) ?? null;
  const chosenExtras = extras.filter((extra) => extraIds.includes(extra.id));

  const goTo = (next: Step) => {
    setStep(next);
    setError(null);
    toTop();
  };

  const problemsOf = (current: Step): Problems => {
    const choice = { sessionTypeId, packageId, extraIds };

    switch (current) {
      case "session": {
        const { sessionType } = sessionProblems(catalog, choice);
        return sessionType ? { sessionType } : {};
      }
      case "package": {
        const { package: pkgProblem, extras: extraProblem } = sessionProblems(
          catalog,
          choice
        );
        return {
          ...(pkgProblem ? { package: pkgProblem } : {}),
          ...(extraProblem ? { extras: extraProblem } : {}),
        };
      }
      case "date":
        return slot ? {} : { slot: "Elige el día y la hora." };
      case "details":
        return answersProblems(asked, answers);
      default:
        return contactProblems(contact, form);
    }
  };

  const pickType = (id: number) => {
    if (id !== sessionTypeId) {
      setSessionTypeId(id);
      setPackageId(null);
      setExtraIds([]);
      setSlot(null);
    }

    setProblems({});
  };

  const send = () =>
    startTransition(async () => {
      setError(null);

      try {
        const result = await submitBooking({
          slug: form.slug,
          submissionId,
          startedAt,
          website,
          turnstileToken: token,
          sessionTypeId,
          packageId,
          extraIds: [...extraIds],
          answers: payloadAnswers(answers),
          contact,
          sessionAt: form.schedule === "off" ? null : slot,
        });

        if (result.ok) {
          setSent(true);
          toTop();
          return;
        }

        setError(result.error);
        // Turnstile tokens work once: get a new one.
        setToken(null);
        setWidgetKey((key) => key + 1);

        if (result.problems?.slot) {
          setSlot(null);
        }

        if (result.problems && Object.keys(result.problems).length > 0) {
          setProblems(result.problems);
          const first = Object.keys(result.problems)[0] ?? "";
          setStep(stepOf(first));
        }
      } catch {
        setError(OFFLINE);
      }
    });

  const next = () => {
    const found = problemsOf(step);
    setProblems(found);

    if (Object.keys(found).length > 0) {
      return;
    }

    const following = steps[index + 1];

    if (following) {
      goTo(following);
    } else if (!preview) {
      send();
    }
  };

  if (sent) {
    const name = firstName(contact.name);
    return (
      <div ref={frame}>
        <Thanks
          embedded={embedded}
          form={form}
          lines={[
            slotLine(form, slot),
            type?.name ?? "",
            pkg ? `${pkg.name} · ${formatMoney(pkg.price)}` : "",
            ...chosenExtras.map((e) => `+ ${e.name} · ${formatMoney(e.price)}`),
          ].filter(Boolean)}
          name={name}
          slot={slot}
          whatsapp={
            form.studioWhatsapp
              ? whatsappUrl(
                  form.studioWhatsapp,
                  bookingWhatsappMessage({
                    clientName: contact.name.trim().replace(SPACE_RUN, " "),
                    packageName: pkg?.name ?? null,
                    studioName: form.studioName,
                    typeName: type?.name ?? "",
                  })
                )
              : null
          }
        />
      </div>
    );
  }

  const last = index === steps.length - 1;
  const body = (
    <StepBody
      answers={answers}
      asked={asked}
      catalog={catalog}
      contact={contact}
      emailRequired={form.emailRequired}
      extraIds={extraIds}
      extras={extras}
      form={form}
      onAnswer={(questionId, value) => {
        setAnswers((current) => ({ ...current, [questionId]: value }));
        clearProblem(`q${questionId}`);
      }}
      onContact={(field, value) => {
        setContact((current) => ({ ...current, [field]: value }));
        clearProblem(field);
      }}
      onPackage={(id) => {
        setPackageId(id);
        setProblems({});
      }}
      onPickSlot={(start) => {
        setSlot(start);
        clearProblem("slot");
      }}
      onPickType={pickType}
      onToggleExtra={(id) => {
        setExtraIds((current) =>
          current.includes(id)
            ? current.filter((extraId) => extraId !== id)
            : [...current, id]
        );
        clearProblem("extras");
      }}
      packageId={packageId}
      packages={packages}
      problems={problems}
      sessionTypeId={sessionTypeId}
      slot={slot}
      step={step}
    />
  );

  return (
    <div ref={frame}>
      <main
        className={cn(
          "mx-auto flex w-full max-w-xl flex-col gap-8 px-5 pt-8",
          embedded ? "pb-6" : "min-h-dvh pb-28"
        )}
      >
        {preview ? (
          <p className="border border-flare/40 bg-flare/10 px-4 py-3 text-sm">
            <strong>Vista previa.</strong> El formulario está apagado: puedes
            recorrerlo, pero no enviar. Enciéndelo en Ajustes → Formulario de
            reserva.
          </p>
        ) : null}
        <Header form={form} step={step} steps={steps} />
        <form
          className="flex flex-col gap-8"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            next();
          }}
        >
          {body}
          {/* Honeypot: people never see it; bots fill it in. */}
          <div
            aria-hidden
            className="absolute -left-[9999px] size-px overflow-hidden"
          >
            <label htmlFor="booking-website">Web</label>
            <input
              autoComplete="off"
              id="booking-website"
              name="website"
              onChange={(event) => setWebsite(event.target.value)}
              tabIndex={-1}
              value={website}
            />
          </div>
          {last && turnstileSiteKey && !preview ? (
            <Turnstile
              key={widgetKey}
              onToken={setToken}
              siteKey={turnstileSiteKey}
            />
          ) : null}
          {error ? (
            <p
              className="border border-destructive/40 bg-destructive/5 px-4 py-3 text-destructive text-sm"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          {/* Fixed to the screen on its own page; inside another site the
            iframe grows with the form, so the buttons simply follow it. */}
          <div
            className={cn(
              "border-border border-t bg-background/95",
              !embedded && "fixed inset-x-0 bottom-0 backdrop-blur"
            )}
          >
            <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-5 py-3">
              {index > 0 ? (
                <Button
                  disabled={pending}
                  onClick={() => goTo(steps[index - 1] ?? "session")}
                  type="button"
                  variant="ghost"
                >
                  <ChevronLeftIcon className="size-4" />
                  Atrás
                </Button>
              ) : (
                <span />
              )}
              <Button
                disabled={
                  pending ||
                  (last && preview) ||
                  (last && Boolean(turnstileSiteKey) && !token)
                }
                type="submit"
              >
                {submitLabel(last, pending)}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
};
