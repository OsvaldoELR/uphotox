// Panel notices («Carteles», platform panel → /admin/carteles): a card on the
// studios' Panel to collect feedback (a poll, an idea box) or point to a
// screen. Pure rules, so they are tested: who sees which one and when, what
// an answer may hold, and the results.

import { APP_LINKS } from "./assistant";

export const NOTICE_KINDS = {
  poll: {
    label: "Encuesta",
    hint: "Opciones para marcar (y «Otra» para escribir).",
  },
  idea: { label: "Idea libre", hint: "Un cuadro para escribir." },
  link: { label: "Enlace", hint: "Un botón a una pantalla de Uphotox." },
} as const;

export type NoticeKind = keyof typeof NOTICE_KINDS;

export const isNoticeKind = (value: unknown): value is NoticeKind =>
  typeof value === "string" && value in NOTICE_KINDS;

export const NOTICE_AUDIENCES = {
  all: "Todos los estudios",
  trialing: "Solo los que están probando",
  paying: "Solo los que pagan",
} as const;

export type NoticeAudience = keyof typeof NOTICE_AUDIENCES;

export const isNoticeAudience = (value: unknown): value is NoticeAudience =>
  typeof value === "string" && value in NOTICE_AUDIENCES;

export const MAX_OPTIONS = 8;
export const MAX_OPTION_LENGTH = 80;
export const MAX_ANSWER_TEXT = 2000;
const DAY_MS = 86_400_000;

export interface NoticeRow {
  readonly allow_other: boolean;
  readonly audience: string;
  readonly body: string | null;
  readonly button_label: string | null;
  readonly button_path: string | null;
  readonly enabled: boolean;
  readonly ends_at: string | null;
  readonly id: number;
  readonly kind: string;
  readonly multiple: boolean;
  readonly options: readonly string[];
  readonly owners_only: boolean;
  readonly repeat_days: number;
  readonly starts_at: string | null;
  readonly studio_ids: readonly number[] | null;
  readonly title: string;
}

export interface NoticeViewer {
  readonly billingStatus: string;
  readonly isOwner: boolean;
  readonly modules: readonly string[];
  readonly studioId: number;
}

/** What the person did with each notice (ms). */
export interface NoticeHistory {
  readonly answeredAt: ReadonlyMap<number, number>;
  readonly dismissedAt: ReadonlyMap<number, number>;
}

const inAudience = (notice: NoticeRow, viewer: NoticeViewer) => {
  if (notice.audience === "trialing") {
    return viewer.billingStatus === "trialing";
  }

  if (notice.audience === "paying") {
    return ["active", "past_due"].includes(viewer.billingStatus);
  }

  return true;
};

/** Live now for this studio and person (ignoring what they did with it). */
export const noticeLive = (
  notice: NoticeRow,
  viewer: NoticeViewer,
  now: number
) =>
  notice.enabled &&
  isNoticeKind(notice.kind) &&
  (!notice.starts_at || Date.parse(notice.starts_at) <= now) &&
  (!notice.ends_at || Date.parse(notice.ends_at) > now) &&
  (notice.studio_ids === null || notice.studio_ids.includes(viewer.studioId)) &&
  (!notice.owners_only || viewer.isOwner) &&
  inAudience(notice, viewer) &&
  // A button to a screen the studio cannot open is never shown.
  (notice.kind !== "link" || noticeLink(notice, viewer.modules) !== null);

/**
 * Whether it should show again: «Ahora no» hides it `repeat_days` (0 = for
 * good); an answered poll or link never comes back; an answered idea box
 * comes back after `repeat_days` (0 = never).
 */
export const noticeDue = (
  notice: Pick<NoticeRow, "id" | "kind" | "repeat_days">,
  history: NoticeHistory,
  now: number
) => {
  const answered = history.answeredAt.get(notice.id);
  const dismissed = history.dismissedAt.get(notice.id);
  const wait = notice.repeat_days * DAY_MS;

  if (answered !== undefined) {
    if (notice.kind !== "idea" || notice.repeat_days === 0) {
      return false;
    }

    if (now - answered < wait) {
      return false;
    }
  }

  if (dismissed !== undefined) {
    return notice.repeat_days > 0 && now - dismissed >= wait;
  }

  return true;
};

/** The one card the Panel shows: the newest notice that is live and due. */
export const pickNotice = <T extends NoticeRow>(
  notices: readonly T[],
  viewer: NoticeViewer,
  history: NoticeHistory,
  now: number
): T | null =>
  [...notices]
    .sort((a, b) => b.id - a.id)
    .find(
      (notice) =>
        noticeLive(notice, viewer, now) && noticeDue(notice, history, now)
    ) ?? null;

/** The link notice's screen for this studio (an APP_LINKS one), or null. */
export const noticeLink = (
  notice: Pick<NoticeRow, "button_path">,
  modules: readonly string[]
) => {
  const link = APP_LINKS.find((item) => item.href === notice.button_path);
  return link && !(link.module && !modules.includes(link.module)) ? link : null;
};

/** What the Panel card needs (no audience or dates). */
export interface PanelNoticeData {
  readonly allowOther: boolean;
  readonly body: string | null;
  readonly button: { readonly href: string; readonly label: string } | null;
  readonly id: number;
  readonly kind: NoticeKind;
  readonly multiple: boolean;
  readonly options: readonly string[];
  readonly title: string;
}

export const toPanelNotice = (
  notice: NoticeRow,
  modules: readonly string[]
): PanelNoticeData => {
  const link = notice.kind === "link" ? noticeLink(notice, modules) : null;

  return {
    id: notice.id,
    kind: isNoticeKind(notice.kind) ? notice.kind : "idea",
    title: notice.title,
    body: notice.body,
    options: notice.options,
    multiple: notice.multiple,
    allowOther: notice.allow_other,
    button:
      link && notice.button_label
        ? { href: link.href, label: notice.button_label }
        : null,
  };
};

/** The editor's options box: one per line, trimmed, no repeats. */
export const cleanOptions = (text: string) => {
  const seen = new Set<string>();
  const options: string[] = [];

  for (const line of text.split("\n")) {
    const option = line.trim().slice(0, MAX_OPTION_LENGTH);
    const key = option.toLocaleLowerCase("es");

    if (option && !seen.has(key)) {
      seen.add(key);
      options.push(option);
    }
  }

  return options.slice(0, MAX_OPTIONS);
};

export type AnswerCheck =
  | { readonly choices: string[]; readonly text: string | null }
  | { readonly error: string };

/**
 * An answer from the browser, checked against the notice: only its own
 * options (one if not multiple), «Otra» only if allowed, something given.
 */
export const cleanAnswer = (
  notice: Pick<NoticeRow, "allow_other" | "kind" | "multiple" | "options">,
  input: { readonly choices?: readonly string[]; readonly text?: string }
): AnswerCheck => {
  const text = input.text?.trim().slice(0, MAX_ANSWER_TEXT) || null;

  if (notice.kind === "idea") {
    return text ? { choices: [], text } : { error: "Escribe tu idea." };
  }

  if (notice.kind !== "poll") {
    return { error: "Este cartel no tiene respuesta." };
  }

  const choices = [
    ...new Set((input.choices ?? []).filter((c) => notice.options.includes(c))),
  ];

  if (!notice.multiple && choices.length > 1) {
    return { error: "Elige solo una." };
  }

  if (text && !notice.allow_other) {
    return { error: "Elige una de las opciones." };
  }

  if (choices.length === 0 && !text) {
    return { error: "Marca al menos una opción o escribe la tuya." };
  }

  return { choices, text };
};

export interface NoticeResults {
  readonly answers: number;
  readonly options: readonly {
    readonly count: number;
    readonly option: string;
  }[];
  /** «Otra» / ideas: the texts, newest first. */
  readonly texts: number;
}

/** Counts per option (most chosen first) and how many wrote something. */
export const noticeResults = (
  notice: Pick<NoticeRow, "options">,
  answers: readonly {
    readonly choices: readonly string[];
    readonly text: string | null;
  }[]
): NoticeResults => ({
  answers: answers.length,
  texts: answers.filter((answer) => answer.text).length,
  options: notice.options
    .map((option) => ({
      option,
      count: answers.filter((answer) => answer.choices.includes(option)).length,
    }))
    .sort((a, b) => b.count - a.count),
});
