/**
 * «Crear con IA» (Ajustes → Catálogo): an AI model reads the studio's price
 * list (text and/or screenshots) and proposes session types, packages,
 * extras and the booking form's questions. Nothing is saved until the
 * studio reviews the proposal and ticks what to add.
 *
 * Pure code, tested in __tests__/catalog-ai.test.ts: the prompt, the JSON
 * schema the model must follow, cleaning what it returns (never trusted:
 * lengths, prices, kinds, sizes), comparing it with what the studio already
 * has, and keeping only what the studio ticked.
 */

import {
  hasOptions,
  isQuestionKind,
  MAX_OPTION,
  MAX_OPTIONS,
  MAX_QUESTION_HELP,
  MAX_QUESTION_LABEL,
  QUESTION_KINDS,
  type QuestionDraft,
  questionProblem,
} from "./booking";
import {
  MAX_CATALOG_NAME,
  MAX_PACKAGE_DESCRIPTION,
  MAX_PACKAGE_PRODUCTS,
  MAX_PRICE,
  MAX_SESSION_TYPE_DESCRIPTION,
  MAX_SESSION_TYPE_NAME,
  normalizeText,
} from "./catalog";
import {
  type ProductKind,
  type ProductSpec,
  parseProductSize,
} from "./gallery-products";

export const MAX_AI_TEXT = 8000;
export const MAX_AI_IMAGES = 4;
/** Requests per studio per day (UTC). */
export const MAX_AI_RUNS_PER_DAY = 20;

const MAX_TYPES = 20;
const MAX_PACKAGES_PER_TYPE = 15;
const MAX_EXTRAS = 30;
const MAX_AI_QUESTIONS = 8;
const MAX_NOTES = 800;
const MAX_PHOTOS = 2000;

// Contact details are always asked by the form itself.
const CONTACT_QUESTION =
  /\b(telefono|whatsapp|celular|movil|correo|e-?mail|email)\b/;

export interface ProposedPackage {
  readonly description: string | null;
  readonly name: string;
  /** Photos included; null = not stated or no limit. */
  readonly photoCount: number | null;
  readonly price: number;
  readonly products: readonly ProductSpec[];
}

export interface ProposedType {
  readonly description: string | null;
  readonly name: string;
  readonly packages: readonly ProposedPackage[];
  readonly questions: readonly QuestionDraft[];
}

export interface ProposedExtra {
  readonly name: string;
  readonly price: number;
  /** Name of the session type it belongs to; null = every type. */
  readonly sessionType: string | null;
}

export interface CatalogProposal {
  readonly commonQuestions: readonly QuestionDraft[];
  readonly extras: readonly ProposedExtra[];
  /** What the model could not work out (prices missing, unreadable…). */
  readonly notes: string | null;
  readonly sessionTypes: readonly ProposedType[];
}

// --- What the model is asked ------------------------------------------------------

const QUESTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    label: { type: "STRING" },
    kind: { type: "STRING", enum: [...QUESTION_KINDS] },
    options: { type: "ARRAY", items: { type: "STRING" } },
    required: { type: "BOOLEAN" },
    title: { type: "BOOLEAN" },
    help: { type: "STRING" },
  },
  required: ["label", "kind", "required"],
} as const;

/** Gemini `responseSchema` (OpenAPI subset). */
export const PROPOSAL_SCHEMA = {
  type: "OBJECT",
  properties: {
    sessionTypes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          description: { type: "STRING" },
          packages: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                price: { type: "NUMBER" },
                photoCount: { type: "INTEGER", nullable: true },
                description: { type: "STRING" },
                products: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      kind: { type: "STRING", enum: ["book", "canvas"] },
                      size: { type: "STRING" },
                    },
                    required: ["kind", "size"],
                  },
                },
              },
              // Required so the model fills them (empty when there is none).
              required: [
                "name",
                "price",
                "photoCount",
                "description",
                "products",
              ],
            },
          },
          questions: { type: "ARRAY", items: QUESTION_SCHEMA },
        },
        required: ["name", "description", "packages", "questions"],
      },
    },
    extras: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          price: { type: "NUMBER" },
          sessionType: { type: "STRING" },
        },
        required: ["name", "price"],
      },
    },
    commonQuestions: { type: "ARRAY", items: QUESTION_SCHEMA },
    notes: { type: "STRING" },
  },
  required: ["sessionTypes", "extras", "commonQuestions"],
} as const;

/** Instructions for the model; the studio's text and images follow. */
export const catalogPrompt = (existingTypes: readonly string[]) =>
  [
    "Ayudas a un estudio de fotografía a configurar su catálogo y su formulario de reserva en Uphotox.",
    "Te paso su descripción, su lista de precios o capturas de sus publicaciones de precios. Devuelve SOLO lo que salga de ahí:",
    "",
    "1. sessionTypes: los tipos de sesión que vende (por ejemplo «Niños y familia», «Smash Cake», «Embarazadas», «Navidad»). Nombre corto, sin precios.",
    "   - description: solo si el material trae un texto de promoción o de presentación de esa sesión; si no, cadena vacía.",
    "   - packages: cada oferta con precio. name corto que la distinga (por ejemplo «12 fotos digitales», «20 fotos + libro 8x8»). price en número, sin símbolo. photoCount = fotos editadas incluidas (null si no se dice o si son ilimitadas). description = lo que incluye, para el cliente, en frases cortas (tiempo, sets, vestuarios, extras incluidos), sin repetir el precio. products = libros y lienzos/canvas incluidos con su medida en pulgadas («6x6», «8x11», «16x20»).",
    "   - Si una oferta viene en un párrafo de promoción (por ejemplo «20 minutos en nuestro set, 5 fotos, $199, ¡cupos limitados!»), lo que incluye (duración, set, fotos, quién participa) va a la description del paquete y lo promocional (cupos, regalos, temporada) a la description de la sesión. No dejes fuera lo que incluye.",
    "   - Copia cada precio exactamente como aparece junto a esa oferta, cifra por cifra; no lo redondees ni lo tomes de otra sesión ni de otra imagen.",
    "   - Si una oferta no tiene precio, no la inventes: no la incluyas y dilo en notes.",
    "   - questions: de 1 a 4 preguntas prácticas que el estudio necesita para preparar ESA sesión (por ejemplo, nombre del niño o la niña, edad que cumple y fecha de cumpleaños en un Smash Cake; semanas de embarazo; nombres de la pareja). La pregunta cuyo nombre identifica la sesión lleva title = true (solo una por tipo y de kind «text»). Nunca preguntes el nombre del cliente, el teléfono, el WhatsApp ni el correo (el formulario ya los pide), ni el tipo de sesión o el paquete (ya se eligen antes).",
    "2. extras: lo que se suma al paquete con su precio (maquillaje, decoración, sesión de bañera…). sessionType = nombre exacto del tipo de sesión al que pertenece, o cadena vacía si vale para todas.",
    "3. commonQuestions: como mucho 3 preguntas para cualquier sesión (por ejemplo, fecha preferida, cómo nos conociste, alguna duda). Si el material trae condiciones (depósito, cancelación, entrega), añade una de kind «consent» con label «Acepto las condiciones» y help = esas condiciones resumidas fielmente.",
    "4. notes: en una o dos frases, lo que no pudiste leer o no estaba claro. Cadena vacía si todo estaba claro.",
    "",
    `Tipos de pregunta (kind): ${QUESTION_KINDS.join(", ")}. options solo para «choice» y «multi».`,
    "Escribe en el idioma del material (normalmente español), con mayúscula inicial y sin MAYÚSCULAS sostenidas ni asteriscos.",
    existingTypes.length > 0
      ? `El estudio ya tiene estos tipos de sesión; si el material habla de uno de ellos, usa exactamente el mismo nombre: ${existingTypes.map((name) => `«${name}»`).join(", ")}.`
      : "El estudio todavía no tiene tipos de sesión.",
  ].join("\n");

// --- Cleaning what the model returns --------------------------------------------------

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const DECORATION = /[*_`]+/g;
const SPACES = /[^\S\n]+/g;
const BLANK_LINES = /\n{3,}/g;

/** Trimmed text without markdown decoration, cut to `max`; null if empty. */
const text = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") {
    return null;
  }

  const clean = value
    .replace(DECORATION, "")
    .replace(SPACES, " ")
    .replace(BLANK_LINES, "\n\n")
    .trim()
    .slice(0, max)
    .trim();

  return clean === "" ? null : clean;
};

const money = (value: unknown): number | null => {
  const amount = typeof value === "string" ? Number(value) : value;

  return typeof amount === "number" &&
    Number.isFinite(amount) &&
    amount >= 0 &&
    amount <= MAX_PRICE
    ? Math.round(amount * 100) / 100
    : null;
};

const photoCount = (value: unknown): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= MAX_PHOTOS
    ? value
    : null;

const products = (value: unknown): ProductSpec[] => {
  const found = new Map<string, ProductSpec>();

  for (const raw of list(value)) {
    if (!isObject(raw)) {
      continue;
    }

    const kind = raw.kind === "canvas" ? "canvas" : "book";
    // «8x11» from the model; { short, long } when the browser sends the
    // reviewed proposal back.
    const written =
      typeof raw.size === "string"
        ? raw.size
        : `${String(raw.short)}x${String(raw.long)}`;
    const size = parseProductSize(written);

    if (size && (raw.kind === "book" || raw.kind === "canvas")) {
      found.set(`${kind}:${size.short}x${size.long}`, {
        kind: kind as ProductKind,
        ...size,
      });
    }
  }

  return [...found.values()].slice(0, MAX_PACKAGE_PRODUCTS);
};

const options = (value: unknown) => {
  const seen = new Set<string>();
  const kept: string[] = [];

  for (const raw of list(value)) {
    const option = text(raw, MAX_OPTION);

    if (option && !seen.has(normalizeText(option))) {
      seen.add(normalizeText(option));
      kept.push(option);
    }
  }

  return kept.slice(0, MAX_OPTIONS);
};

const question = (raw: unknown): QuestionDraft | null => {
  if (!isObject(raw)) {
    return null;
  }

  const label = text(raw.label, MAX_QUESTION_LABEL);

  if (!label || CONTACT_QUESTION.test(normalizeText(label))) {
    return null;
  }

  let kind =
    typeof raw.kind === "string" && isQuestionKind(raw.kind)
      ? raw.kind
      : "text";
  const choices = hasOptions(kind) ? options(raw.options) : [];

  // A list question without options is asked as plain text.
  if (hasOptions(kind) && choices.length === 0) {
    kind = "text";
  }

  const draft: QuestionDraft = {
    label,
    help: text(raw.help, MAX_QUESTION_HELP),
    kind,
    options: hasOptions(kind) ? choices : null,
    required: kind === "consent" ? true : raw.required === true,
    role: raw.title === true && kind === "text" ? "title" : null,
  };

  return questionProblem(draft) ? null : draft;
};

/** Up to 8 questions, no repeated labels, one title at most. */
const questions = (value: unknown): QuestionDraft[] => {
  const seen = new Set<string>();
  const kept: QuestionDraft[] = [];
  let titled = false;

  for (const raw of list(value)) {
    const draft = question(raw);

    if (!draft || seen.has(normalizeText(draft.label))) {
      continue;
    }

    seen.add(normalizeText(draft.label));
    const isTitle: boolean = draft.role === "title" && !titled;
    titled ||= isTitle;
    kept.push({ ...draft, role: isTitle ? "title" : null });
  }

  return kept.slice(0, MAX_AI_QUESTIONS);
};

const pkg = (raw: unknown): ProposedPackage | null => {
  if (!isObject(raw)) {
    return null;
  }

  const name = text(raw.name, MAX_CATALOG_NAME);
  const price = money(raw.price);

  return name && price !== null
    ? {
        name,
        price,
        photoCount: photoCount(raw.photoCount),
        description: text(raw.description, MAX_PACKAGE_DESCRIPTION),
        products: products(raw.products),
      }
    : null;
};

/**
 * What the model returned, cleaned: invalid entries dropped, lengths cut,
 * types with the same name merged. Also used on what the browser sends back
 * when the studio applies its choice. Null if nothing usable.
 */
export const cleanProposal = (raw: unknown): CatalogProposal | null => {
  if (!isObject(raw)) {
    return null;
  }

  const types = new Map<string, ProposedType>();

  for (const item of list(raw.sessionTypes)) {
    if (!isObject(item)) {
      continue;
    }

    const name = text(item.name, MAX_SESSION_TYPE_NAME);

    if (!name) {
      continue;
    }

    const key = normalizeText(name);
    const previous = types.get(key);
    const packages = list(item.packages)
      .map(pkg)
      .filter((p): p is ProposedPackage => p !== null);

    types.set(key, {
      name: previous?.name ?? name,
      description:
        previous?.description ??
        text(item.description, MAX_SESSION_TYPE_DESCRIPTION),
      packages: uniqueByName([
        ...(previous?.packages ?? []),
        ...packages,
      ]).slice(0, MAX_PACKAGES_PER_TYPE),
      questions: previous?.questions.length
        ? previous.questions
        : questions(item.questions),
    });
  }

  const sessionTypes = [...types.values()].slice(0, MAX_TYPES);
  const typeNames = new Map(
    sessionTypes.map((type) => [normalizeText(type.name), type.name])
  );
  const extras = uniqueByName(
    list(raw.extras).flatMap((item): ProposedExtra[] => {
      if (!isObject(item)) {
        return [];
      }

      const name = text(item.name, MAX_CATALOG_NAME);
      const price = money(item.price);
      const typeName = text(item.sessionType, MAX_SESSION_TYPE_NAME);

      return name && price !== null
        ? [
            {
              name,
              price,
              // An unknown type: offered with every type.
              sessionType: typeName
                ? (typeNames.get(normalizeText(typeName)) ?? typeName)
                : null,
            },
          ]
        : [];
    })
  ).slice(0, MAX_EXTRAS);
  const commonQuestions = questions(raw.commonQuestions).slice(0, 4);

  if (
    sessionTypes.length === 0 &&
    extras.length === 0 &&
    commonQuestions.length === 0
  ) {
    return null;
  }

  return {
    sessionTypes,
    extras,
    commonQuestions,
    notes: text(raw.notes, MAX_NOTES),
  };
};

const uniqueByName = <T extends { readonly name: string }>(
  items: readonly T[]
) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeText(item.name);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

// --- Compared with what the studio has ------------------------------------------------

/** What the studio already has, to mark repeats («Ya lo tienes»). */
export interface ExistingCatalog {
  readonly extras: readonly { readonly name: string }[];
  readonly packages: readonly {
    readonly name: string;
    readonly sessionTypeId: number;
  }[];
  readonly questions: readonly {
    readonly label: string;
    readonly sessionTypeId: number | null;
  }[];
  readonly sessionTypes: readonly {
    readonly id: number;
    readonly name: string;
  }[];
}

export interface ReviewEntry<T> {
  /** Already in the studio: never added again. */
  readonly exists: boolean;
  readonly item: T;
  /** Stable id for the review's checkboxes. */
  readonly key: string;
}

export interface ReviewType extends ReviewEntry<ProposedType> {
  /** The studio's own type with that name (its packages go there). */
  readonly existingId: number | null;
  readonly packages: readonly ReviewEntry<ProposedPackage>[];
  readonly questions: readonly ReviewEntry<QuestionDraft>[];
}

export interface CatalogReview {
  readonly commonQuestions: readonly ReviewEntry<QuestionDraft>[];
  readonly extras: readonly ReviewEntry<ProposedExtra>[];
  readonly notes: string | null;
  readonly sessionTypes: readonly ReviewType[];
}

const sameName = (a: string, b: string) =>
  normalizeText(a) === normalizeText(b);

export const reviewProposal = (
  proposal: CatalogProposal,
  existing: ExistingCatalog
): CatalogReview => ({
  notes: proposal.notes,
  sessionTypes: proposal.sessionTypes.map((type, t) => {
    const own = existing.sessionTypes.find((e) => sameName(e.name, type.name));
    const id = own?.id ?? null;

    return {
      key: `t${t}`,
      item: type,
      exists: id !== null,
      existingId: id,
      packages: type.packages.map((item, p) => ({
        key: `t${t}p${p}`,
        item,
        exists: existing.packages.some(
          (e) => e.sessionTypeId === id && sameName(e.name, item.name)
        ),
      })),
      questions: type.questions.map((item, q) => ({
        key: `t${t}q${q}`,
        item,
        exists:
          id !== null &&
          existing.questions.some(
            (e) => e.sessionTypeId === id && sameName(e.label, item.label)
          ),
      })),
    };
  }),
  extras: proposal.extras.map((item, e) => ({
    key: `e${e}`,
    item,
    exists: existing.extras.some((x) => sameName(x.name, item.name)),
  })),
  commonQuestions: proposal.commonQuestions.map((item, q) => ({
    key: `c${q}`,
    item,
    exists: existing.questions.some(
      (e) => e.sessionTypeId === null && sameName(e.label, item.label)
    ),
  })),
});

/** Every new entry is ticked to start with; repeats are not. */
export const initialSelection = (review: CatalogReview) =>
  new Set<string>([
    ...review.sessionTypes.flatMap((type) => [
      type.key,
      ...type.packages.filter((p) => !p.exists).map((p) => p.key),
      ...type.questions.filter((q) => !q.exists).map((q) => q.key),
    ]),
    ...review.extras.filter((e) => !e.exists).map((e) => e.key),
    ...review.commonQuestions.filter((q) => !q.exists).map((q) => q.key),
  ]);

const picked = <T>(
  entries: readonly ReviewEntry<T>[],
  selected: ReadonlySet<string>
) => entries.filter((e) => !e.exists && selected.has(e.key)).map((e) => e.item);

/**
 * The part of the proposal the studio ticked, without anything it already
 * has. A session type left unticked takes its packages and questions with
 * it; one the studio already has is kept so new packages go into it.
 */
export const selectedProposal = (
  review: CatalogReview,
  selected: ReadonlySet<string>
): CatalogProposal => {
  const sessionTypes = review.sessionTypes
    .filter((type) => selected.has(type.key))
    .map((type) => ({
      ...type.item,
      // An existing type keeps its own text.
      description: type.exists ? null : type.item.description,
      packages: picked(type.packages, selected),
      questions: picked(type.questions, selected),
    }))
    .filter(
      (type) =>
        !review.sessionTypes.find((t) => t.item.name === type.name)?.exists ||
        type.packages.length > 0 ||
        type.questions.length > 0
    );
  const kept = new Set(sessionTypes.map((type) => normalizeText(type.name)));

  return {
    sessionTypes,
    // An extra of a type that is not added nor the studio's: every type.
    extras: picked(review.extras, selected).map((extra) =>
      extra.sessionType === null ||
      kept.has(normalizeText(extra.sessionType)) ||
      review.sessionTypes.some(
        (t) => t.exists && sameName(t.item.name, extra.sessionType ?? "")
      )
        ? extra
        : { ...extra, sessionType: null }
    ),
    commonQuestions: picked(review.commonQuestions, selected),
    notes: null,
  };
};

/**
 * «3 tipos de sesión, 9 paquetes, 2 extras y 7 preguntas»: what will be
 * created (types the studio already has are not counted).
 */
export const proposalSummary = (
  proposal: CatalogProposal,
  existingTypes: readonly string[] = []
) => {
  const count = (n: number, one: string, many: string) =>
    n > 0 ? [`${n} ${n === 1 ? one : many}`] : [];
  const questionsCount =
    proposal.commonQuestions.length +
    proposal.sessionTypes.reduce((sum, t) => sum + t.questions.length, 0);
  const parts = [
    ...count(
      proposal.sessionTypes.filter(
        (type) => !existingTypes.some((name) => sameName(name, type.name))
      ).length,
      "tipo de sesión",
      "tipos de sesión"
    ),
    ...count(
      proposal.sessionTypes.reduce((sum, t) => sum + t.packages.length, 0),
      "paquete",
      "paquetes"
    ),
    ...count(proposal.extras.length, "extra", "extras"),
    ...count(questionsCount, "pregunta", "preguntas"),
  ];

  if (parts.length <= 1) {
    return parts[0] ?? "nada";
  }

  return `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`;
};
