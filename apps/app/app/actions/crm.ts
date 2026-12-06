"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cleanTag, MAX_TAGS, sameTag } from "@/lib/crm";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

// Client record of the CRM (docs/plan-crm.md, phase 1): new clients without
// a card, tags, family and the hand-written part of the timeline. RLS is
// the gate; the checks here only give a clear message.

const firstIssue = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Revisa los datos.";

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    schema.nullable()
  );

const revalidateClient = (clientId?: number) => {
  revalidatePath("/clientes");

  if (clientId) {
    revalidatePath(`/clientes/${clientId}`);
  }
};

// --- New client ----------------------------------------------------------------

const newClientSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del cliente.")
    .max(120, "Máximo 120 caracteres."),
  email: optional(z.email("El correo no es válido.").max(320)),
  phone: optional(z.string().trim().max(40, "Máximo 40 caracteres.")),
  notes: optional(z.string().trim().max(2000, "Máximo 2000 caracteres.")),
});

/** A client without a session yet (someone who wrote asking for prices). */
export const addClient = async (
  input: z.input<typeof newClientSchema>
): Promise<{ error: string } | { ok: true; id: number }> => {
  const context = await requireStudio();

  if (!context.can("clients.manage")) {
    return { error: "No tienes permiso para crear clientes." };
  }

  const parsed = newClientSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .insert({
      studio_id: context.studio.id,
      full_name: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      notes: parsed.data.notes,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "No se pudo crear el cliente." };
  }

  revalidateClient();
  return { ok: true, id: data.id };
};

// --- Tags ----------------------------------------------------------------------

const tagsSchema = z
  .array(z.string())
  .max(MAX_TAGS, `Máximo ${MAX_TAGS} etiquetas por cliente.`);

/** Replaces the client's tags with these (same tag in any case = one). */
export const setClientTags = async (
  clientId: number,
  input: string[]
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("clients.manage")) {
    return { error: "No tienes permiso para editar clientes." };
  }

  const parsed = tagsSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const wanted: string[] = [];

  for (const value of parsed.data) {
    const tag = cleanTag(value);

    if (!tag) {
      return { error: "Cada etiqueta lleva de 1 a 40 caracteres." };
    }

    if (!wanted.some((existing) => sameTag(existing, tag))) {
      wanted.push(tag);
    }
  }

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("client_tags")
    .select("id, name")
    .eq("client_id", clientId);

  if (readError) {
    return { error: "No se pudieron guardar las etiquetas." };
  }

  const removed = (current ?? []).filter(
    (row) => !wanted.some((tag) => tag === row.name)
  );
  const added = wanted.filter(
    (tag) => !(current ?? []).some((row) => row.name === tag)
  );

  // Removed first: a tag whose spelling changed («vip» → «VIP») would
  // otherwise hit the case-insensitive unique index.
  if (removed.length) {
    const { error } = await supabase
      .from("client_tags")
      .delete()
      .in(
        "id",
        removed.map((row) => row.id)
      );

    if (error) {
      return { error: "No se pudieron guardar las etiquetas." };
    }
  }

  if (added.length) {
    const { error } = await supabase.from("client_tags").insert(
      added.map((name) => ({
        studio_id: context.studio.id,
        client_id: clientId,
        name,
      }))
    );

    if (error) {
      return { error: "No se pudieron guardar las etiquetas." };
    }
  }

  revalidateClient(clientId);
  return { ok: true };
};

// --- Family --------------------------------------------------------------------

const personSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre.")
    .max(80, "Máximo 80 caracteres."),
  relation: z.enum(["child", "expected", "partner", "other"]),
  birthDate: optional(
    z.iso
      .date("La fecha no es válida.")
      .refine(
        (value) => value >= "1900-01-01" && value <= "2100-12-31",
        "La fecha no es válida."
      )
  ),
});

/** Adds a person to the client's family, or edits one (personId). */
export const saveClientPerson = async (
  clientId: number,
  personId: number | null,
  input: z.input<typeof personSchema>
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("clients.manage")) {
    return { error: "No tienes permiso para editar clientes." };
  }

  const parsed = personSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const values = {
    name: parsed.data.name,
    relation: parsed.data.relation,
    birth_date: parsed.data.birthDate,
  };
  const supabase = await createClient();
  const { data, error } = personId
    ? await supabase
        .from("client_people")
        .update(values)
        .eq("id", personId)
        .eq("client_id", clientId)
        .select("id")
    : await supabase
        .from("client_people")
        .insert({
          ...values,
          studio_id: context.studio.id,
          client_id: clientId,
        })
        .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar." };
  }

  revalidateClient(clientId);
  revalidatePath("/campanas/tareas");
  return { ok: true };
};

export const deleteClientPerson = async (
  clientId: number,
  personId: number
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("clients.manage")) {
    return { error: "No tienes permiso para editar clientes." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_people")
    .delete()
    .eq("id", personId)
    .eq("client_id", clientId)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo quitar." };
  }

  revalidateClient(clientId);
  revalidatePath("/campanas/tareas");
  return { ok: true };
};

// --- Timeline ------------------------------------------------------------------

const activitySchema = z.object({
  kind: z.enum(["note", "call", "whatsapp", "email", "meeting"]),
  body: z
    .string()
    .trim()
    .min(1, "Escribe qué pasó.")
    .max(4000, "Máximo 4000 caracteres."),
});

/** Writes on the client's timeline, as the member, now. */
export const addClientActivity = async (
  clientId: number,
  input: z.input<typeof activitySchema>
): Promise<ActionResult> => {
  const context = await requireStudio();
  const parsed = activitySchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_activities")
    .insert({
      studio_id: context.studio.id,
      client_id: clientId,
      kind: parsed.data.kind,
      body: parsed.data.body,
    })
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar." };
  }

  revalidateClient(clientId);
  return { ok: true };
};

export const updateClientActivity = async (
  clientId: number,
  activityId: number,
  input: z.input<typeof activitySchema>
): Promise<ActionResult> => {
  await requireStudio();
  const parsed = activitySchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_activities")
    .update({ kind: parsed.data.kind, body: parsed.data.body })
    .eq("id", activityId)
    .eq("client_id", clientId)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar (solo su autor puede cambiarla)." };
  }

  revalidateClient(clientId);
  return { ok: true };
};

export const deleteClientActivity = async (
  clientId: number,
  activityId: number
): Promise<ActionResult> => {
  await requireStudio();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_activities")
    .delete()
    .eq("id", activityId)
    .eq("client_id", clientId)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo borrar (solo su autor puede borrarla)." };
  }

  revalidateClient(clientId);
  return { ok: true };
};
