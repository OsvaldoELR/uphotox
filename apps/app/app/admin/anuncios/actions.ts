"use server";

import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  cleanLink,
  isPlacement,
  MAX_ANNOUNCEMENT_LABEL,
  MAX_ANNOUNCEMENT_MESSAGE,
} from "@/lib/announcements";
import { requirePlatformAdmin } from "@/lib/platform";

type Result =
  | { readonly ok: true; readonly id: number }
  | { readonly error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const announcementSchema = z.object({
  id: z.number().int().positive().nullable(),
  message: z.string().trim().min(1).max(MAX_ANNOUNCEMENT_MESSAGE),
  linkUrl: z.string().trim().max(500),
  linkLabel: z.string().trim().max(MAX_ANNOUNCEMENT_LABEL),
  placements: z.array(z.string()).max(5),
  // null = every studio.
  studioIds: z.array(z.number().int().positive()).max(500).nullable(),
  // Days in UTC (the platform panel works in UTC): from 00:00 of the first
  // to the end of the last.
  startsOn: z.union([z.literal(""), z.string().regex(DAY)]),
  endsOn: z.union([z.literal(""), z.string().regex(DAY)]),
  enabled: z.boolean(),
});

export type AnnouncementInput = z.input<typeof announcementSchema>;

const revalidate = () => revalidatePath("/admin/anuncios", "layout");

/** Create or edit an announcement (platform admins only). */
export const saveAnnouncement = async (
  input: AnnouncementInput
): Promise<Result> => {
  const { admin, userId } = await requirePlatformAdmin();
  const parsed = announcementSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error: `Revisa el anuncio: el texto lleva de 1 a ${MAX_ANNOUNCEMENT_MESSAGE} caracteres y el del enlace, hasta ${MAX_ANNOUNCEMENT_LABEL}.`,
    };
  }

  const data = parsed.data;
  const link = data.linkUrl ? cleanLink(data.linkUrl) : null;

  if (data.linkUrl && !link) {
    return { error: "El enlace tiene que ser una dirección https://." };
  }

  const placements = [...new Set(data.placements.filter(isPlacement))];

  if (placements.length === 0) {
    return { error: "Elige dónde se ve: galerías, formulario o los dos." };
  }

  if (data.studioIds?.length === 0) {
    return { error: "Elige al menos un estudio, o «Todos los estudios»." };
  }

  const startsAt = data.startsOn ? `${data.startsOn}T00:00:00.000Z` : null;
  const endsAt = data.endsOn
    ? new Date(
        Date.parse(`${data.endsOn}T00:00:00.000Z`) + DAY_MS
      ).toISOString()
    : null;

  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return {
      error: "La fecha de fin tiene que ser igual o posterior a la de inicio.",
    };
  }

  const row = {
    message: data.message,
    link_url: link,
    link_label: link && data.linkLabel ? data.linkLabel : null,
    placements,
    studio_ids: data.studioIds ? [...new Set(data.studioIds)] : null,
    starts_at: startsAt,
    ends_at: endsAt,
    enabled: data.enabled,
  };

  const { data: saved, error } = data.id
    ? await admin
        .from("platform_announcements")
        .update(row)
        .eq("id", data.id)
        .select("id")
        .maybeSingle()
    : await admin
        .from("platform_announcements")
        .insert({ ...row, created_by: userId })
        .select("id")
        .single();

  if (error || !saved) {
    log.error("Announcements: could not save", { id: data.id, error });
    return { error: "No se pudo guardar el anuncio. Inténtalo de nuevo." };
  }

  revalidate();
  return { ok: true, id: saved.id };
};

/** Switch an announcement on or off from the list. */
export const setAnnouncementEnabled = async (
  id: number,
  enabled: boolean
): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { data, error } = await admin
    .from("platform_announcements")
    .update({ enabled })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { error: "No se pudo cambiar el anuncio." };
  }

  revalidate();
  return { ok: true, id };
};

/** Delete an announcement for good (its click count goes with it). */
export const deleteAnnouncement = async (id: number): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin
    .from("platform_announcements")
    .delete()
    .eq("id", id);

  if (error) {
    return { error: "No se pudo borrar el anuncio." };
  }

  revalidate();
  return { ok: true, id };
};
