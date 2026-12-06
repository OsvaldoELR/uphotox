/**
 * Booking form rules (phase 2 of docs/plan-formularios.md). Pure: used by
 * the public page (/reservar/<slug>) to check each step in the browser, by
 * its action to check the whole response again on the server, and by
 * Ajustes → Formulario de reserva. Tested in __tests__/booking.test.ts.
 */

import {
  type Catalog,
  type CatalogExtra,
  type CatalogPackage,
  type CatalogSessionType,
  choiceTotal,
  normalizeText,
  packageSummary,
} from "./catalog";
import { formatInZone } from "./dates";
import { formatMoney } from "./gallery";

// --- Questions -------------------------------------------------------------------

export const QUESTION_KINDS = [
  "text",
  "long_text",
  "number",
  "date",
  "choice",
  "multi",
  "yes_no",
  "consent",
] as const;

export type QuestionKind = (typeof QUESTION_KINDS)[number];

export const QUESTION_KIND_LABELS: Record<QuestionKind, string> = {
  text: "Texto corto",
  long_text: "Texto largo",
  number: "Número",
  date: "Fecha",
  choice: "Una opción de una lista",
  multi: "Varias opciones de una lista",
  yes_no: "Sí o no",
  consent: "Casilla de aceptación",
};

export const isQuestionKind = (value: string): value is QuestionKind =>
  (QUESTION_KINDS as readonly string[]).includes(value);

/** Kinds whose answers are picked from a list. */
export const hasOptions = (kind: QuestionKind) =>
  kind === "choice" || kind === "multi";

/** What a question's answer fills in the client's important dates. */
export type QuestionFill = "person_name" | "birth_date" | "due_date";

export const QUESTION_FILLS: readonly {
  readonly id: QuestionFill;
  /** The answer type it needs. */
  readonly kind: "text" | "date";
  readonly label: string;
}[] = [
  { id: "person_name", kind: "text", label: "Nombre del niño/a o del bebé" },
  { id: "birth_date", kind: "date", label: "Fecha de nacimiento" },
  { id: "due_date", kind: "date", label: "Fecha prevista de parto" },
];

export const isQuestionFill = (value: unknown): value is QuestionFill =>
  QUESTION_FILLS.some((fill) => fill.id === value);

export interface BookingQuestion {
  /**
   * Where the answer also goes in the client record («Fechas importantes»,
   * client_people): the child's name, birth date or the due date. Missing or
   * null = only on the card.
   */
  readonly fills?: QuestionFill | null;
  readonly help: string | null;
  readonly id: number;
  readonly kind: QuestionKind;
  readonly label: string;
  readonly options: readonly string[] | null;
  /**
   * Asked only when the client picks one of these packages of its session
   * type («¿Estudio o exterior?» only with the 12-photo ones); null = with
   * any package. Always null on common questions.
   */
  readonly packageIds: readonly number[] | null;
  readonly position: number;
  readonly required: boolean;
  /** «title»: the answer names the card («Mateo · Smash Cake»). */
  readonly role: "title" | null;
  /** Null = asked with every session type. */
  readonly sessionTypeId: number | null;
}

/** A question before it is saved (templates, the editor's dialog). */
export type QuestionDraft = Omit<
  BookingQuestion,
  "id" | "packageIds" | "position" | "sessionTypeId"
>;

export const MAX_QUESTION_LABEL = 200;
export const MAX_QUESTION_HELP = 1000;
export const MAX_OPTIONS = 20;
export const MAX_OPTION = 80;
export const MAX_QUESTIONS_PER_LIST = 30;
export const MAX_FORM_TITLE = 80;
export const MAX_FORM_TEXT = 1000;
const MAX_SHORT_ANSWER = 200;
const MAX_LONG_ANSWER = 2000;
const MAX_NAME = 120;
const MAX_CARD_TITLE = 120;
const SPACE_RUN = /\s+/g;

/** The questions of one session type, then the common ones, each in order. */
export const questionsFor = (
  questions: readonly BookingQuestion[],
  sessionTypeId: number | null
) => {
  const ordered = [...questions].sort(
    (a, b) => a.position - b.position || a.id - b.id
  );

  return {
    own:
      sessionTypeId === null
        ? []
        : ordered.filter((q) => q.sessionTypeId === sessionTypeId),
    common: ordered.filter((q) => q.sessionTypeId === null),
  };
};

/** Whether a question is asked with the package the client picked. */
export const asksWith = (
  question: Pick<BookingQuestion, "packageIds">,
  packageId: number | null
) =>
  question.packageIds === null ||
  (packageId !== null && question.packageIds.includes(packageId));

/**
 * Every question the client answers for a session type and package, in
 * order. The server asks the same ones, so a required question the client
 * never saw is never demanded.
 */
export const askedQuestions = (
  questions: readonly BookingQuestion[],
  sessionTypeId: number | null,
  packageId: number | null
) => {
  const { own, common } = questionsFor(questions, sessionTypeId);
  return [...own.filter((q) => asksWith(q, packageId)), ...common];
};

/**
 * The package condition of a question in the editor: null when it is asked
 * with every package; otherwise the ids kept, only packages of its type
 * (none left = every package).
 */
export const packageCondition = (
  picked: readonly number[],
  typePackageIds: readonly number[]
) => {
  const valid = [...new Set(picked)].filter((id) =>
    typePackageIds.includes(id)
  );
  return valid.length === 0 ? null : valid;
};

/** Options from the editor's textarea: one per line, trimmed, no repeats. */
export const parseOptions = (text: string) => {
  const seen = new Set<string>();
  const options: string[] = [];

  for (const line of text.split("\n")) {
    const option = line.trim().replace(SPACE_RUN, " ");
    const key = normalizeText(option);

    if (option && !seen.has(key)) {
      seen.add(key);
      options.push(option);
    }
  }

  return options;
};

/** What is wrong with a question in the editor, or null. */
export const questionProblem = (draft: QuestionDraft) => {
  if (!draft.label.trim()) {
    return "Escribe la pregunta.";
  }

  if (draft.label.trim().length > MAX_QUESTION_LABEL) {
    return `La pregunta admite hasta ${MAX_QUESTION_LABEL} caracteres.`;
  }

  if ((draft.help?.length ?? 0) > MAX_QUESTION_HELP) {
    return `La ayuda admite hasta ${MAX_QUESTION_HELP} caracteres.`;
  }

  if (hasOptions(draft.kind)) {
    const options = draft.options ?? [];

    if (options.length === 0) {
      return "Escribe al menos una opción (una por línea).";
    }

    if (options.length > MAX_OPTIONS) {
      return `Como máximo ${MAX_OPTIONS} opciones.`;
    }

    if (options.some((option) => option.length > MAX_OPTION)) {
      return `Cada opción admite hasta ${MAX_OPTION} caracteres.`;
    }
  }

  if (draft.role === "title" && draft.kind !== "text") {
    return "Solo una pregunta de texto corto puede dar el título de la tarjeta.";
  }

  const fill = QUESTION_FILLS.find((entry) => entry.id === draft.fills);

  if (fill && fill.kind !== draft.kind) {
    return fill.kind === "date"
      ? `«${fill.label}» necesita una respuesta de tipo fecha.`
      : `«${fill.label}» necesita una respuesta de texto corto.`;
  }

  return null;
};

// --- Answers ---------------------------------------------------------------------

/** text kinds → string, multi → string[], yes_no → "yes" | "no", consent → boolean. */
export type Answer = string | readonly string[] | boolean;

export type Answers = Readonly<Record<number, Answer | undefined>>;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const NUMBER = /^-?\d{1,9}(?:[.,]\d{1,2})?$/;
const LEADING_00 = /^00/;
const LEADING_ZEROS = /^0+/;

const isEmpty = (answer: Answer | undefined) =>
  answer === undefined ||
  answer === false ||
  (typeof answer === "string" && answer.trim() === "") ||
  (Array.isArray(answer) && answer.length === 0);

const isRealDay = (value: string) => {
  const match = DAY.exec(value);

  if (!match) {
    return false;
  }

  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    year >= 1900 &&
    year <= 2100 &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const textProblem = (answer: Answer, max: number) => {
  if (typeof answer !== "string") {
    return "Respuesta no válida.";
  }

  return answer.trim().length > max ? `Como máximo ${max} caracteres.` : null;
};

const kindProblem = (question: BookingQuestion, answer: Answer) => {
  switch (question.kind) {
    case "text":
      return textProblem(answer, MAX_SHORT_ANSWER);
    case "long_text":
      return textProblem(answer, MAX_LONG_ANSWER);
    case "number":
      return typeof answer === "string" && NUMBER.test(answer.trim())
        ? null
        : "Escribe un número.";
    case "date":
      return typeof answer === "string" && isRealDay(answer.trim())
        ? null
        : "Elige una fecha.";
    case "choice":
      return typeof answer === "string" &&
        (question.options ?? []).includes(answer)
        ? null
        : "Elige una de las opciones.";
    case "multi":
      return Array.isArray(answer) &&
        answer.every((option) => (question.options ?? []).includes(option))
        ? null
        : "Elige entre las opciones.";
    case "yes_no":
      return answer === "yes" || answer === "no" ? null : "Elige sí o no.";
    case "consent":
      return answer === true ? null : "Marca la casilla.";
    default:
      return "Respuesta no válida.";
  }
};

/** What is wrong with one answer, or null. */
export const answerProblem = (
  question: BookingQuestion,
  answer: Answer | undefined
) => {
  if (isEmpty(answer)) {
    if (!question.required) {
      return null;
    }

    return question.kind === "consent"
      ? "Marca la casilla para continuar."
      : "Responde esta pregunta.";
  }

  return kindProblem(question, answer as Answer);
};

/** Problems of a list of questions, by question id. */
export const answersProblems = (
  questions: readonly BookingQuestion[],
  answers: Answers
) => {
  const problems: Record<string, string> = {};

  for (const question of questions) {
    const problem = answerProblem(question, answers[question.id]);

    if (problem) {
      problems[`q${question.id}`] = problem;
    }
  }

  return problems;
};

const LONG_DAY: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
  year: "numeric",
};

/** An answer as it reads in the card's notes and the studio's email. */
export const answerText = (question: BookingQuestion, answer: Answer) => {
  if (question.kind === "yes_no") {
    return answer === "yes" ? "Sí" : "No";
  }

  if (question.kind === "consent") {
    return "Aceptado";
  }

  if (Array.isArray(answer)) {
    return answer.join(", ");
  }

  const text = String(answer).trim().replace(SPACE_RUN, " ");

  // A calendar day, not an instant: read and shown in UTC so it never moves.
  return question.kind === "date"
    ? formatInZone(`${text}T12:00:00Z`, "UTC", LONG_DAY)
    : text;
};

// --- Catalog on the form ---------------------------------------------------------

/** Session types the client can choose: the active ones. */
export const bookableTypes = (catalog: Catalog): CatalogSessionType[] =>
  catalog.sessionTypes.filter((type) => !type.archived);

/** Active packages of a session type, cheapest first. */
export const typePackages = (
  catalog: Catalog,
  sessionTypeId: number | null
): CatalogPackage[] =>
  catalog.packages
    .filter((pkg) => !pkg.archived && pkg.sessionTypeId === sessionTypeId)
    .sort((a, b) => a.price - b.price || a.id - b.id);

/** Active extras offered with a session type (its own and every type's). */
export const typeExtras = (
  catalog: Catalog,
  sessionTypeId: number | null
): CatalogExtra[] =>
  sessionTypeId === null
    ? []
    : catalog.extras.filter(
        (extra) =>
          !extra.archived &&
          (extra.sessionTypeId === null ||
            extra.sessionTypeId === sessionTypeId)
      );

export interface SessionChoice {
  readonly extraIds: readonly number[];
  readonly packageId: number | null;
  readonly sessionTypeId: number | null;
}

/** Problems of the session step (type, package, extras), by field. */
export const sessionProblems = (catalog: Catalog, choice: SessionChoice) => {
  const problems: Record<string, string> = {};
  const types = bookableTypes(catalog);
  const type = types.find((t) => t.id === choice.sessionTypeId);

  if (!type) {
    problems.sessionType =
      types.length === 0
        ? "Este estudio aún no tiene sesiones para reservar."
        : "Elige el tipo de sesión.";
    return problems;
  }

  const packages = typePackages(catalog, type.id);

  if (choice.packageId === null) {
    if (packages.length > 0) {
      problems.package = "Elige un paquete.";
    }
  } else if (!packages.some((pkg) => pkg.id === choice.packageId)) {
    problems.package = "Ese paquete ya no está disponible. Elige otro.";
  }

  const offered = new Set(typeExtras(catalog, type.id).map((e) => e.id));

  if (choice.extraIds.some((extraId) => !offered.has(extraId))) {
    problems.extras = "Algún extra ya no está disponible. Revisa los extras.";
  }

  return problems;
};

// --- Contact -----------------------------------------------------------------------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NON_DIGITS = /\D/g;
const WHATSAPP_DIGITS = /^[1-9]\d{7,14}$/;
const INTERNATIONAL = /^\s*(?:\+|00)/;
// Longest first, so «593» wins over «59…» and «1» comes last.
const COUNTRY_CODES = [
  "593",
  "591",
  "595",
  "598",
  "502",
  "503",
  "504",
  "505",
  "506",
  "507",
  "34",
  "51",
  "52",
  "53",
  "54",
  "56",
  "57",
  "58",
  "1",
];

/** Country code of the studio's own WhatsApp («1» for +1 786…), «1» by default. */
export const countryCodeOf = (studioWhatsapp: string | null) =>
  (studioWhatsapp &&
    COUNTRY_CODES.find((code) => studioWhatsapp.startsWith(code))) ||
  "1";

/**
 * The client's WhatsApp as «+<digits>», or null if it cannot be a number.
 * Without «+» or «00» the studio's country code is added («786 555 1234» in
 * Miami → «+17865551234»), unless the number already starts with it and is
 * long enough to include it.
 */
export const normalizePhone = (input: string, countryCode: string) => {
  const digits = input.replace(NON_DIGITS, "");

  if (!digits) {
    return null;
  }

  let full: string;

  if (INTERNATIONAL.test(input)) {
    full = digits.replace(LEADING_00, "");
  } else if (digits.startsWith(countryCode) && digits.length >= 11) {
    full = digits;
  } else {
    full = `${countryCode}${digits.replace(LEADING_ZEROS, "")}`;
  }

  return WHATSAPP_DIGITS.test(full) && full.length >= 10 ? `+${full}` : null;
};

export interface ContactInput {
  readonly email: string;
  readonly name: string;
  readonly phone: string;
}

/** Problems of the contact step, by field. */
export const contactProblems = (
  contact: ContactInput,
  options: { readonly countryCode: string; readonly emailRequired: boolean }
) => {
  const problems: Record<string, string> = {};
  const name = contact.name.trim();
  const email = contact.email.trim();

  if (!name) {
    problems.name = "Escribe tu nombre.";
  } else if (name.length > MAX_NAME) {
    problems.name = `Como máximo ${MAX_NAME} caracteres.`;
  }

  if (!contact.phone.trim()) {
    problems.phone = "Escribe tu WhatsApp.";
  } else if (!normalizePhone(contact.phone, options.countryCode)) {
    problems.phone =
      "Revisa el número. Si no es de aquí, escríbelo con el código de país (+34 612 345 678).";
  }

  if (email) {
    if (!EMAIL.test(email) || email.length > 254) {
      problems.email = "Revisa el correo (por ejemplo, nombre@gmail.com).";
    }
  } else if (options.emailRequired) {
    problems.email = "Escribe tu correo.";
  }

  return problems;
};

// --- The whole response --------------------------------------------------------------

export interface BookingInput extends SessionChoice {
  readonly answers: Answers;
  readonly contact: ContactInput;
}

export interface BookingContext {
  readonly catalog: Catalog;
  readonly countryCode: string;
  readonly emailRequired: boolean;
  readonly questions: readonly BookingQuestion[];
  readonly receivedAt: Date;
  readonly timeZone: string;
}

export interface BookingAnswer {
  readonly answer: string;
  readonly label: string;
  readonly question_id: number;
}

/** An important date for the client record (client_people). */
export interface BookingPerson {
  /** YYYY-MM-DD: birth date, or the due date when relation = expected. */
  readonly birthDate: string;
  readonly name: string;
  readonly relation: "child" | "expected";
}

/** What the RPC writes (public.submit_booking), plus the important dates. */
export interface Booking {
  readonly answers: readonly BookingAnswer[];
  readonly clientName: string;
  readonly email: string | null;
  readonly extraIds: readonly number[];
  readonly notes: string;
  readonly packageId: number | null;
  /** Added to the client's important dates after the RPC. */
  readonly people: readonly BookingPerson[];
  readonly phone: string;
  readonly sessionTypeId: number;
  readonly title: string;
}

const MAX_PERSON_NAME = 80;

/**
 * The important dates a response fills (questions marked «Guardar en la
 * ficha»): a birth date becomes a child, a due date a baby on the way. The
 * name comes from the «nombre» question, else (for a child) from the card's
 * title question, else a generic one the studio can edit.
 */
export const peopleFromAnswers = (
  questions: readonly BookingQuestion[],
  answers: Answers,
  titleAnswer: string | null
): BookingPerson[] => {
  const first = (fill: QuestionFill) => {
    for (const question of questions) {
      const answer = answers[question.id];

      if (question.fills === fill && typeof answer === "string") {
        const text = answer.trim().replace(SPACE_RUN, " ");

        if (text) {
          return text;
        }
      }
    }

    return null;
  };
  const day = (fill: QuestionFill) => {
    const value = first(fill);
    return value && DAY.test(value) ? value : null;
  };
  const name = first("person_name");
  const people: BookingPerson[] = [];
  const birth = day("birth_date");
  const due = day("due_date");

  if (birth) {
    people.push({
      name: clip(name ?? titleAnswer?.trim() ?? "Hijo/a", MAX_PERSON_NAME),
      relation: "child",
      birthDate: birth,
    });
  }

  if (due) {
    people.push({
      name: clip(birth ? "Bebé" : (name ?? "Bebé"), MAX_PERSON_NAME),
      relation: "expected",
      birthDate: due,
    });
  }

  return people;
};

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** «Mateo · Smash Cake»: the title answer (or the client's name) and the type. */
export const cardTitle = (
  titleAnswer: string | null,
  clientName: string,
  typeName: string
) => {
  const who = (titleAnswer?.trim() || clientName.trim()).replace(
    SPACE_RUN,
    " "
  );
  const suffix = ` · ${typeName.trim()}`;
  return `${clip(who, Math.max(MAX_CARD_TITLE - suffix.length, 20))}${suffix}`.slice(
    0,
    MAX_CARD_TITLE
  );
};

const RECEIVED: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

/**
 * The card's notes: «Sesión:», «Paquete:» and «Extras:» lines (the same
 * ones the catalog reads in notes), the total, then every answer.
 */
export const bookingNotes = (input: {
  readonly answers: readonly BookingAnswer[];
  readonly extras: readonly CatalogExtra[];
  readonly pkg: CatalogPackage | null;
  readonly receivedAt: Date;
  readonly timeZone: string;
  readonly typeName: string;
}) => {
  const lines = [`Sesión: ${input.typeName}`];

  if (input.pkg) {
    lines.push(`Paquete: ${input.pkg.name} · ${packageSummary(input.pkg)}`);
  }

  if (input.extras.length > 0) {
    lines.push(
      `Extras: ${input.extras.map((e) => `${e.name} - ${formatMoney(e.price)}`).join(", ")}`
    );
  }

  const total = choiceTotal(input.pkg, input.extras);

  if (total !== null && input.extras.length > 0) {
    lines.push(`Total: ${formatMoney(total)}`);
  }

  if (input.answers.length > 0) {
    lines.push("", "Respuestas del formulario:");

    for (const { label, answer } of input.answers) {
      lines.push(`• ${label}: ${answer}`);
    }
  }

  lines.push(
    "",
    `Recibido por el formulario de reserva el ${formatInZone(input.receivedAt, input.timeZone, RECEIVED)}.`
  );

  return lines.join("\n").slice(0, 5000);
};

export type BookingCheck =
  | { readonly ok: true; readonly booking: Booking }
  | { readonly ok: false; readonly problems: Record<string, string> };

/** The whole response checked against the form and the catalog. */
export const checkBooking = (
  context: BookingContext,
  input: BookingInput
): BookingCheck => {
  const questions = askedQuestions(
    context.questions,
    input.sessionTypeId,
    input.packageId
  );
  const problems = {
    ...sessionProblems(context.catalog, input),
    ...answersProblems(questions, input.answers),
    ...contactProblems(input.contact, context),
  };
  const type = context.catalog.sessionTypes.find(
    (t) => t.id === input.sessionTypeId
  );
  const phone = normalizePhone(input.contact.phone, context.countryCode);

  if (Object.keys(problems).length > 0 || !type || !phone) {
    return { ok: false, problems };
  }

  const pkg =
    context.catalog.packages.find((p) => p.id === input.packageId) ?? null;
  const extraIds = [...new Set(input.extraIds)];
  const extras = context.catalog.extras.filter((e) => extraIds.includes(e.id));
  const answers: BookingAnswer[] = [];
  let titleAnswer: string | null = null;

  for (const question of questions) {
    const answer = input.answers[question.id];

    if (isEmpty(answer)) {
      continue;
    }

    const text = answerText(question, answer as Answer);
    answers.push({
      question_id: question.id,
      label: question.label,
      answer: text,
    });

    // The session type's own title question wins over a common one.
    if (question.role === "title" && titleAnswer === null) {
      titleAnswer = text;
    }
  }

  const clientName = input.contact.name.trim().replace(SPACE_RUN, " ");

  return {
    ok: true,
    booking: {
      answers,
      clientName,
      email: input.contact.email.trim() || null,
      extraIds: extras.map((e) => e.id),
      notes: bookingNotes({
        answers,
        extras,
        pkg,
        receivedAt: context.receivedAt,
        timeZone: context.timeZone,
        typeName: type.name,
      }),
      packageId: pkg?.id ?? null,
      people: peopleFromAnswers(questions, input.answers, titleAnswer),
      phone,
      sessionTypeId: type.id,
      title: cardTitle(titleAnswer, clientName, type.name),
    },
  };
};

// --- The address ---------------------------------------------------------------------

const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const NOT_SLUG = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;

/** «Lente Libre Studio» → «lente-libre-studio» (a suggestion for the address). */
export const slugify = (name: string) => {
  const slug = normalizeText(name)
    .replace(NOT_SLUG, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, 40)
    .replace(EDGE_HYPHENS, "");

  return slug.length >= 3 ? slug : `estudio-${slug || "foto"}`.slice(0, 40);
};

/** What is wrong with an address, or null (same rule as the database). */
export const slugProblem = (slug: string) => {
  if (slug.length < 3 || slug.length > 40) {
    return "Entre 3 y 40 caracteres.";
  }

  if (!SLUG.test(slug) || slug.includes("--")) {
    return "Solo minúsculas sin acentos, números y guiones (sin guion al principio ni al final).";
  }

  return null;
};

// --- Templates -------------------------------------------------------------------------

const ask = (
  label: string,
  kind: QuestionKind,
  extra: Partial<QuestionDraft> = {}
): QuestionDraft => ({
  label,
  kind,
  help: null,
  options: null,
  required: false,
  role: null,
  ...extra,
});

const TEMPLATES: readonly {
  readonly match: RegExp;
  readonly questions: readonly QuestionDraft[];
}[] = [
  {
    match: /smash|cake|pastel|primer ano/,
    questions: [
      ask("¿Cómo se llama el bebé?", "text", { required: true, role: "title" }),
      ask("¿Cuándo cumple un año?", "date", { required: true }),
      ask("¿Qué temática quieres para la decoración?", "long_text", {
        help: "Colores, personajes o una idea. Si no lo sabes aún, déjalo en blanco.",
      }),
    ],
  },
  {
    match: /embaraz|matern|maternity|premama/,
    questions: [
      ask("¿De cuántas semanas estás?", "number", { required: true }),
      ask("¿Saldrán tu pareja o tus hijos en las fotos?", "yes_no"),
    ],
  },
  {
    match: /recien nacid|newborn/,
    questions: [
      ask("¿Cómo se llama el bebé?", "text", { role: "title" }),
      ask("¿Cuándo nació (o cuándo nacerá)?", "date", { required: true }),
    ],
  },
  {
    match: /boda|wedding|novios/,
    questions: [
      ask("Nombre de los novios", "text", { required: true, role: "title" }),
      ask("¿Cuándo es la boda?", "date", { required: true }),
      ask("¿Dónde será?", "text"),
    ],
  },
  {
    match: /nino|nina|famili|infantil|kids|bebe/,
    questions: [
      ask("¿Cómo se llama el niño o la niña?", "text", {
        required: true,
        role: "title",
      }),
      ask("¿Qué edad tiene?", "text", { required: true }),
      ask("¿Cuándo es su cumpleaños?", "date"),
    ],
  },
  {
    match: /retrato|headshot|profesional|corporativ/,
    questions: [
      ask("¿Para qué usarás las fotos?", "choice", {
        options: ["Redes sociales", "Trabajo o LinkedIn", "Un regalo", "Otro"],
      }),
    ],
  },
  {
    match: /navidad|christmas|valentin|madres|padres|halloween|pascua/,
    questions: [
      ask("¿Quiénes saldrán en las fotos?", "text", { required: true }),
    ],
  },
];

/** Suggested questions for a session type, from its name (empty if unknown). */
export const templateQuestions = (typeName: string): QuestionDraft[] => {
  const name = normalizeText(typeName);
  return [...(TEMPLATES.find((t) => t.match.test(name))?.questions ?? [])];
};

/** Suggested questions asked with every session type. */
export const COMMON_TEMPLATE: readonly QuestionDraft[] = [
  ask("¿Qué fecha te gustaría para la sesión?", "text", {
    help: "Por ejemplo: un sábado de diciembre por la tarde. Te confirmamos la fecha por WhatsApp.",
  }),
  ask("¿Cómo nos conociste?", "choice", {
    options: [
      "Instagram",
      "Facebook",
      "TikTok",
      "Google",
      "Me lo recomendaron",
      "Ya soy cliente",
      "Otro",
    ],
  }),
  ask("¿Tienes alguna duda?", "long_text"),
];

/** Prefilled WhatsApp message from the «¡Reserva recibida!» screen. */
export const bookingWhatsappMessage = (input: {
  readonly clientName: string;
  readonly packageName: string | null;
  readonly studioName: string;
  readonly typeName: string;
}) =>
  `Hola ${input.studioName}, soy ${input.clientName}. Acabo de enviar mi reserva de ${input.typeName}${input.packageName ? ` (${input.packageName})` : ""}.`;
