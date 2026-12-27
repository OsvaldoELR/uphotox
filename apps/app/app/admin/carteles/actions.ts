"use server";

import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cleanOptions, isNoticeAudience, isNoticeKind } from "@/lib/notices";
import { requirePlatformAdmin } from "@/lib/platform";
import { isTipLink } from "@/lib/tips";

type Result =
  | { readonly ok: true; readonly id?: number }
  | { readonly error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const noticeSchema = z.object({
  id: z.number().int().positive().nullable(),
  kind: z.string(),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(1000),
  options: z.string().max(2000),
  multiple: z.boolean(),
  allowOther: z.boolean(),
  buttonLabel: z.string().trim().max(40),
  buttonPath: z.string().trim().max(100),
  audience: z.string(),
  ownersOnly: z.boolean(),
  // null = every studio.
  studioIds: z.array(z.number().int().positive()).max(500).nullable(),
  // UTC days, like the rest of the panel.
  startsOn: z.union([z.literal(""), z.string().regex(DAY)]),
  endsOn: z.union([z.literal(""), z.string().regex(DAY)]),
  repeatDays: z.number().int().min(0).max(365),
  enabled: z.boolean(),
});

export type NoticeInput = z.input<typeof noticeSchema>;

const revalidate = () => revalidatePath("/admin/carteles", "layout");

/** Checks that depend on the kind; null when it is fine. */
const kindProblem = (
  data: z.infer<typeof noticeSchema>,
  options: readonly string[]
) => {
  if (data.kind === "poll" && options.length < 2) {
    return "Una encuesta necesita al menos 2 opciones (una por línea).";
  }

  if (
    data.kind === "link" &&
    !(data.buttonLabel && data.buttonPath && isTipLink(data.buttonPath))
  ) {
    return "Elige el texto del botón y la pantalla a la que lleva.";
  }

  return null;
};

/** Create or edit a Panel notice (platform admins only). */
export const saveNotice = async (input: NoticeInput): Promise<Result> => {
  const { admin, userId } = await requirePlatformAdmin();
  const parsed = noticeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error:
        "Revisa el cartel: el título lleva de 1 a 120 caracteres y el texto hasta 1000.",
    };
  }

  const data = parsed.data;

  if (!(isNoticeKind(data.kind) && isNoticeAudience(data.audience))) {
    return { error: "Elige el tipo de cartel y a quién le sale." };
  }

  const options = data.kind === "poll" ? cleanOptions(data.options) : [];
  const problem = kindProblem(data, options);

  if (problem) {
    return { error: problem };
  }

  const startsAt = data.startsOn ? `${data.startsOn}T00:00:00Z` : null;
  const endsAt = data.endsOn
    ? new Date(Date.parse(`${data.endsOn}T00:00:00Z`) + DAY_MS).toISOString()
    : null;

  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return { error: "La fecha de fin va después de la de inicio." };
  }

  const row = {
    kind: data.kind,
    title: data.title,
    body: data.body || null,
    options,
    multiple: data.multiple,
    allow_other: data.kind === "poll" && data.allowOther,
    button_label: data.kind === "link" ? data.buttonLabel : null,
    button_path: data.kind === "link" ? data.buttonPath : null,
    audience: data.audience,
    owners_only: data.ownersOnly,
    studio_ids:
      data.studioIds && data.studioIds.length > 0 ? data.studioIds : null,
    starts_at: startsAt,
    ends_at: endsAt,
    repeat_days: data.repeatDays,
    enabled: data.enabled,
  };

  const { data: saved, error } = data.id
    ? await admin
        .from("platform_notices")
        .update(row)
        .eq("id", data.id)
        .select("id")
        .single()
    : await admin
        .from("platform_notices")
        .insert({ ...row, created_by: userId })
        .select("id")
        .single();

  if (error) {
    log.error("Notices: could not save", { error: error.message });
    return { error: "No se pudo guardar. Inténtalo de nuevo." };
  }

  revalidate();
  return { ok: true, id: saved.id };
};

export const setNoticeEnabled = async (
  id: number,
  enabled: boolean
): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin
    .from("platform_notices")
    .update({ enabled })
    .eq("id", id);

  if (error) {
    return { error: "No se pudo guardar." };
  }

  revalidate();
  return { ok: true };
};

/** Deleting a notice also deletes its answers. */
export const deleteNotice = async (id: number): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin.from("platform_notices").delete().eq("id", id);

  if (error) {
    return { error: "No se pudo borrar." };
  }

  revalidate();
  return { ok: true };
};
