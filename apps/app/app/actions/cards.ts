"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { POSITION_STEP } from "@/lib/board-templates";
import { holdState } from "@/lib/booking-deposit";
import {
  CARD_EVENT_COLUMNS,
  type CardHistoryEntry,
  toCardHistoryEntry,
} from "@/lib/card-history";
import { type CardCatalogChoice, choiceProblem } from "@/lib/catalog";
import { loadCatalog } from "@/lib/catalog-data";
import { notifyStageEntry } from "@/lib/notify";
import { keepBookingTime } from "@/lib/payment-requests";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

const firstIssue = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Revisa los datos.";

// Empty form fields arrive as "" and are stored as null.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    schema.nullable()
  );

const clientEmail = optional(
  z.email("El correo del cliente no es válido.").max(320)
);

const revalidateBoard = (boardId: number) => {
  revalidatePath(`/tableros/${boardId}`);
  revalidatePath("/");
  revalidatePath("/agenda");
};

// --- Create ----------------------------------------------------------------

const createCardSchema = z.object({
  boardId: z.number().int().positive(),
  stageId: z.number().int().positive(),
  /** A client the studio already has; without it, a new one is created. */
  clientId: z.number().int().positive().nullable().optional(),
  clientName: z.string().trim().max(120, "Máximo 120 caracteres."),
  clientPhone: optional(
    z.string().trim().max(40, "El teléfono admite hasta 40 caracteres.")
  ),
  clientEmail,
  title: optional(z.string().trim().max(120, "Máximo 120 caracteres.")),
  /** "start" puts the card on top of the stage (header «+» button). */
  placement: z.enum(["start", "end"]).default("end"),
  /** From the agenda: when the session is (ISO) and who does it. */
  sessionAt: z.iso.datetime({ offset: true }).nullable().optional(),
  assignedTo: z.uuid().nullable().optional(),
});

type CreateCardData = z.output<typeof createCardSchema>;

/** The card's client: the chosen one (RLS says if it is theirs) or a new row. */
const clientForCard = async (
  supabase: Awaited<ReturnType<typeof createClient>>,
  studioId: number,
  data: CreateCardData
): Promise<
  { id: number; name: string; created: boolean } | { error: string }
> => {
  if (data.clientId) {
    const { data: existing } = await supabase
      .from("clients")
      .select("id, full_name")
      .eq("id", data.clientId)
      .maybeSingle();

    return existing
      ? { id: existing.id, name: existing.full_name, created: false }
      : { error: "Ese cliente ya no existe. Elige otro." };
  }

  if (!data.clientName) {
    return { error: "Escribe el nombre del cliente." };
  }

  const { data: created, error } = await supabase
    .from("clients")
    .insert({
      studio_id: studioId,
      full_name: data.clientName,
      phone: data.clientPhone,
      email: data.clientEmail,
    })
    .select("id")
    .single();

  return error
    ? { error: "No se pudo guardar el cliente." }
    : { id: created.id, name: data.clientName, created: true };
};

export const createCard = async (
  input: z.input<typeof createCardSchema>
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.create")) {
    return { error: "No tienes permiso para añadir tarjetas." };
  }

  const parsed = createCardSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const { boardId, stageId, title } = parsed.data;
  const supabase = await createClient();
  const client = await clientForCard(supabase, context.studio.id, parsed.data);

  if ("error" in client) {
    return client;
  }

  const atStart = parsed.data.placement === "start";
  const { data: edge } = await supabase
    .from("cards")
    .select("position")
    .eq("stage_id", stageId)
    .order("position", { ascending: atStart })
    .limit(1)
    .maybeSingle();

  // Positions are floats: before the first card or after the last one.
  const position = atStart
    ? (edge?.position ?? POSITION_STEP) - POSITION_STEP
    : (edge?.position ?? 0) + POSITION_STEP;

  const { data: card, error } = await supabase
    .from("cards")
    .insert({
      studio_id: context.studio.id,
      board_id: boardId,
      stage_id: stageId,
      client_id: client.id,
      title: title ?? client.name,
      position,
      session_at: parsed.data.sessionAt ?? null,
      // Restricted members only see their own cards, so they own new ones.
      assigned_to: context.member.onlyAssigned
        ? context.userId
        : (parsed.data.assignedTo ?? null),
    })
    .select("id")
    .single();

  if (error) {
    // Only the row made for this card; never a client they already had.
    if (client.created) {
      await supabase.from("clients").delete().eq("id", client.id);
    }

    return { error: "No se pudo crear la tarjeta." };
  }

  after(() =>
    notifyStageEntry({
      supabase,
      context,
      cardId: card.id,
      fromStageId: null,
      toStageId: stageId,
    })
  );

  revalidateBoard(boardId);
  return { ok: true };
};

// --- Move ------------------------------------------------------------------

const moveCardSchema = z.object({
  cardId: z.number().int().positive(),
  toStageId: z.number().int().positive(),
  position: z.number().finite(),
});

export const moveCard = async (
  input: z.input<typeof moveCardSchema>
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.move")) {
    return { error: "No tienes permiso para mover tarjetas." };
  }

  const parsed = moveCardSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Movimiento no válido." };
  }

  const { cardId, toStageId, position } = parsed.data;
  const supabase = await createClient();

  const { data: current } = await supabase
    .from("cards")
    .select("stage_id, board_id")
    .eq("id", cardId)
    .maybeSingle();

  if (!current) {
    return { error: "La tarjeta ya no existe." };
  }

  const { data, error } = await supabase
    .from("cards")
    .update({ stage_id: toStageId, position })
    .eq("id", cardId)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo mover la tarjeta." };
  }

  if (current.stage_id !== toStageId) {
    after(() =>
      notifyStageEntry({
        supabase,
        context,
        cardId,
        fromStageId: current.stage_id,
        toStageId,
      })
    );
  }

  revalidateBoard(current.board_id);
  return { ok: true };
};

// --- Update ----------------------------------------------------------------

const updateCardSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "La tarjeta necesita un título.")
    .max(120, "Máximo 120 caracteres."),
  clientName: optional(z.string().trim().max(120, "Máximo 120 caracteres.")),
  clientEmail,
  clientPhone: optional(z.string().trim().max(40, "Máximo 40 caracteres.")),
  sessionAt: optional(z.iso.datetime({ offset: true })),
  galleryUrl: optional(
    z.url({
      protocol: /^https?$/,
      error: "El enlace debe empezar por https://",
    })
  ),
  notes: optional(z.string().trim().max(5000, "Máximo 5000 caracteres.")),
  assignedTo: optional(z.uuid()),
  // Session type, package and extras from the catalog. Absent = unchanged.
  catalog: z
    .object({
      sessionTypeId: z.number().int().positive().nullable(),
      packageId: z.number().int().positive().nullable(),
      extraIds: z.array(z.number().int().positive()).max(20),
    })
    .optional(),
});

export type UpdateCardInput = z.input<typeof updateCardSchema>;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The card's current catalog choice, or why the new one cannot be saved. */
const checkCatalogChoice = async (
  supabase: Supabase,
  cardId: number,
  choice: CardCatalogChoice
) => {
  const [catalog, { data: card }] = await Promise.all([
    loadCatalog(supabase),
    supabase
      .from("cards")
      .select("session_type_id, package_id, extras:card_extras(extra_id)")
      .eq("id", cardId)
      .maybeSingle(),
  ]);
  const previous: CardCatalogChoice = {
    sessionTypeId: card?.session_type_id ?? null,
    packageId: card?.package_id ?? null,
    extraIds: (card?.extras ?? []).map((row) => row.extra_id),
  };

  return { previous, problem: choiceProblem(catalog, choice, previous) };
};

/** Adds and removes the card's extras so they match the choice. */
const syncCardExtras = async (
  supabase: Supabase,
  studioId: number,
  cardId: number,
  previous: readonly number[],
  next: readonly number[]
) => {
  const removed = previous.filter((extraId) => !next.includes(extraId));
  const added = [...new Set(next)].filter(
    (extraId) => !previous.includes(extraId)
  );
  const { error: removeError } = removed.length
    ? await supabase
        .from("card_extras")
        .delete()
        .eq("card_id", cardId)
        .in("extra_id", removed)
    : { error: null };
  const { error: addError } = added.length
    ? await supabase.from("card_extras").insert(
        added.map((extraId) => ({
          card_id: cardId,
          extra_id: extraId,
          studio_id: studioId,
        }))
      )
    : { error: null };

  return !(removeError || addError);
};

/** The deposit never came and the studio agreed another date: it is firm. */
const agreedAnotherDate = (
  card: {
    readonly hold_until: string | null;
    readonly session_at: string | null;
  },
  sessionAt: string | null | undefined
) =>
  holdState(card.hold_until, Date.now()) === "expired" &&
  Boolean(sessionAt) &&
  Date.parse(sessionAt as string) !== Date.parse(card.session_at ?? "");

export const updateCard = async (
  cardId: number,
  input: UpdateCardInput
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.edit")) {
    return { error: "No tienes permiso para editar tarjetas." };
  }

  const parsed = updateCardSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const values = parsed.data;
  const supabase = await createClient();
  const { data: card } = await supabase
    .from("cards")
    .select("board_id, client_id, session_at, hold_until")
    .eq("id", cardId)
    .maybeSingle();

  if (!card) {
    return { error: "La tarjeta ya no existe." };
  }

  // Checked before writing anything, so a bad choice saves nothing.
  const catalogCheck = values.catalog
    ? await checkCatalogChoice(supabase, cardId, values.catalog)
    : null;

  if (catalogCheck?.problem) {
    return { error: catalogCheck.problem };
  }

  let clientId = card.client_id;
  const clientFields = {
    email: values.clientEmail,
    phone: values.clientPhone,
  };

  if (clientId) {
    const { error } = await supabase
      .from("clients")
      .update(
        values.clientName
          ? { full_name: values.clientName, ...clientFields }
          : clientFields
      )
      .eq("id", clientId);

    if (error) {
      return { error: "No se pudieron guardar los datos del cliente." };
    }
  } else if (values.clientName) {
    const { data: client, error } = await supabase
      .from("clients")
      .insert({
        studio_id: context.studio.id,
        full_name: values.clientName,
        ...clientFields,
      })
      .select("id")
      .single();

    if (error) {
      return { error: "No se pudieron guardar los datos del cliente." };
    }

    clientId = client.id;
  }

  const { data, error } = await supabase
    .from("cards")
    .update({
      ...(agreedAnotherDate(card, values.sessionAt) && { hold_until: null }),
      title: values.title,
      client_id: clientId,
      session_at: values.sessionAt,
      gallery_url: values.galleryUrl,
      notes: values.notes,
      assigned_to: values.assignedTo,
      ...(values.catalog && {
        session_type_id: values.catalog.sessionTypeId,
        package_id: values.catalog.packageId,
      }),
    })
    .eq("id", cardId)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar la tarjeta." };
  }

  const extrasSaved =
    !(values.catalog && catalogCheck) ||
    (await syncCardExtras(
      supabase,
      context.studio.id,
      cardId,
      catalogCheck.previous.extraIds,
      values.catalog.extraIds
    ));

  revalidateBoard(card.board_id);
  return extrasSaved
    ? { ok: true }
    : { error: "Se guardó la tarjeta, pero no sus extras. Revísalos." };
};

// --- Confirm a date the client proposed -------------------------------------

/**
 * A booking form in «Solicitud» mode leaves the client's proposed time on
 * the card as pending (cards.session_pending); the studio confirms it here.
 */
export const confirmCardSession = async (
  cardId: number
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.edit")) {
    return { error: "No tienes permiso para editar tarjetas." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cards")
    .update({ session_pending: false, hold_until: null })
    .eq("id", cardId)
    .select("board_id");

  const boardId = data?.[0]?.board_id;

  if (error || !boardId) {
    return { error: "No se pudo confirmar la fecha." };
  }

  revalidateBoard(boardId);
  return { ok: true };
};

/** A booking waiting for its deposit: 24 more hours for its time. */
export const extendCardHold = async (cardId: number): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.edit")) {
    return { error: "No tienes permiso para editar tarjetas." };
  }

  // RLS: a card they cannot see is not found.
  const { data: card } = await (await createClient())
    .from("cards")
    .select("id, board_id, hold_until")
    .eq("id", cardId)
    .maybeSingle();

  if (!card?.hold_until) {
    return { error: "Esa reserva ya no espera un depósito." };
  }

  const kept = await keepBookingTime(card.id, { minutes: 24 * 60 }).catch(
    () => null
  );

  if (!kept) {
    return {
      error:
        kept === false
          ? "Esa hora ya está ocupada o ya pasó. Cambia la fecha de la tarjeta."
          : "No se pudo guardar la fecha. Inténtalo de nuevo.",
    };
  }

  revalidateBoard(card.board_id);
  return { ok: true };
};

// --- Delete ----------------------------------------------------------------

export const deleteCard = async (cardId: number): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.delete")) {
    return { error: "No tienes permiso para eliminar tarjetas." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cards")
    .delete()
    .eq("id", cardId)
    .select("board_id, cover_path");

  const boardId = data?.[0]?.board_id;

  if (error || !boardId) {
    return { error: "No se pudo eliminar la tarjeta." };
  }

  const coverPath = data?.[0]?.cover_path;

  if (coverPath) {
    await supabase.storage.from("card-covers").remove([coverPath]);
  }

  // Its gallery photos (if any) were queued for deletion by the cascade.
  scheduleStorageCleanup();
  revalidateBoard(boardId);
  return { ok: true };
};

// --- History ---------------------------------------------------------------

export const getCardHistory = async (
  cardId: number
): Promise<CardHistoryEntry[]> => {
  await requireStudio();

  const supabase = await createClient();
  const { data } = await supabase
    .from("card_events")
    .select(CARD_EVENT_COLUMNS)
    .eq("card_id", cardId)
    .order("id", { ascending: false })
    .limit(50);

  return (data ?? []).map(toCardHistoryEntry);
};

// --- Cover photo -----------------------------------------------------------

const COVER_BUCKET = "card-covers";
const COVER_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};
// The browser compresses to a ~640px thumbnail first; this is a safety cap
// (the bucket enforces the same limit).
const COVER_MAX_BYTES = 512 * 1024;

/** Stores a compressed thumbnail under <studio_id>/<card_id>/ and links it. */
export const uploadCardCover = async (
  cardId: number,
  formData: FormData
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.edit")) {
    return { error: "No tienes permiso para editar tarjetas." };
  }

  const file = formData.get("cover");

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elige una imagen." };
  }

  const extension = COVER_TYPES[file.type];

  if (!extension) {
    return { error: "Formato no admitido. Usa JPG, PNG o WebP." };
  }

  if (file.size > COVER_MAX_BYTES) {
    return { error: "La imagen pesa demasiado incluso comprimida." };
  }

  const supabase = await createClient();
  const { data: card } = await supabase
    .from("cards")
    .select("board_id, cover_path")
    .eq("id", cardId)
    .maybeSingle();

  if (!card) {
    return { error: "La tarjeta ya no existe." };
  }

  const path = `${context.studio.id}/${cardId}/${crypto.randomUUID()}.${extension}`;
  const storage = supabase.storage.from(COVER_BUCKET);
  const { error: uploadError } = await storage.upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });

  if (uploadError) {
    return { error: "No se pudo subir la foto." };
  }

  const { data, error } = await supabase
    .from("cards")
    .update({ cover_path: path })
    .eq("id", cardId)
    .select("id");

  if (error || !data?.length) {
    await storage.remove([path]);
    return { error: "No se pudo guardar la foto en la tarjeta." };
  }

  if (card.cover_path) {
    await storage.remove([card.cover_path]);
  }

  revalidateBoard(card.board_id);
  return { ok: true };
};

export const removeCardCover = async (
  cardId: number
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("cards.edit")) {
    return { error: "No tienes permiso para editar tarjetas." };
  }

  const supabase = await createClient();
  const { data: card } = await supabase
    .from("cards")
    .select("board_id, cover_path")
    .eq("id", cardId)
    .maybeSingle();

  if (!card?.cover_path) {
    return { ok: true };
  }

  const { error } = await supabase
    .from("cards")
    .update({ cover_path: null })
    .eq("id", cardId);

  if (error) {
    return { error: "No se pudo quitar la foto." };
  }

  await supabase.storage.from(COVER_BUCKET).remove([card.cover_path]);
  revalidateBoard(card.board_id);
  return { ok: true };
};
