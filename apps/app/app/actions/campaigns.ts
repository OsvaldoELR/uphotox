"use server";

import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  type AudienceCount,
  campaignsCanSend,
  countAudience,
  loadCampaignClients,
  processPending,
  queueBroadcast,
  renderCampaignEmail,
} from "@/lib/campaign-send";
import { toAudience, toTrigger } from "@/lib/campaigns";
import { sendEmail } from "@/lib/email";
import { requireStudio, type StudioContext } from "@/lib/studio";
import type { ActionResult } from "./boards";

// Campañas (docs/plan-crm.md). Campaigns are written through RLS
// (campaigns.manage); counting, previews and sending read every client of
// the studio with the admin client, after that permission check.

const NO_ACCESS = "No tienes permiso para gestionar el marketing.";

const firstIssue = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Revisa los datos.";

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    schema.nullable()
  );

const campaignSchema = z
  .object({
    kind: z.enum(["broadcast", "automation"]),
    name: z
      .string()
      .trim()
      .min(1, "Ponle un nombre.")
      .max(120, "Máximo 120 caracteres en el nombre."),
    subject: optional(
      z.string().trim().max(200, "Máximo 200 caracteres en el asunto.")
    ),
    heading: optional(z.string().trim().max(120, "Máximo 120 en el título.")),
    body: optional(
      z.string().trim().max(5000, "Máximo 5000 caracteres en el texto.")
    ),
    buttonLabel: optional(
      z.string().trim().max(40, "Máximo 40 caracteres en el botón.")
    ),
    buttonUrl: optional(
      z
        .url("El enlace del botón no es válido.")
        .max(500)
        .regex(/^https?:\/\//, "El enlace debe empezar por https://")
    ),
    audience: z.unknown().transform(toAudience),
    trigger: z.unknown().transform(toTrigger),
    enabled: z.boolean().default(false),
    // Automations: send the email, create a task, or both.
    sendEmail: z.boolean().default(true),
    taskTitle: optional(
      z.string().trim().max(200, "Máximo 200 caracteres en la tarea.")
    ),
    taskAssignee: optional(z.uuid()),
  })
  .refine((value) => value.kind === "broadcast" || value.trigger !== null, {
    message: "Elige cuándo se envía.",
  })
  .refine(
    (value) => value.kind === "broadcast" || value.sendEmail || value.taskTitle,
    { message: "Elige qué hace: mandar el correo, crear una tarea o las dos." }
  )
  .refine(
    (value) =>
      (value.kind === "automation" && !value.sendEmail) || value.subject,
    { message: "Escribe el asunto." }
  )
  .refine(
    (value) => (value.kind === "automation" && !value.sendEmail) || value.body,
    { message: "Escribe el texto del correo." }
  )
  .refine((value) => Boolean(value.buttonLabel) === Boolean(value.buttonUrl), {
    message: "El botón necesita texto y enlace (o ninguno de los dos).",
  });

export type CampaignInput = z.input<typeof campaignSchema>;

const requireCampaigns = async (): Promise<
  { context: StudioContext } | { error: string }
> => {
  const context = await requireStudio();
  return context.can("campaigns.manage") ? { context } : { error: NO_ACCESS };
};

const revalidateCampaigns = (id?: number) => {
  revalidatePath("/campanas", "layout");

  if (id) {
    revalidatePath(`/campanas/${id}`);
  }
};

/** Creates (id null) or edits a campaign; returns its id. */
export const saveCampaign = async (
  id: number | null,
  input: CampaignInput
): Promise<{ error: string } | { ok: true; id: number }> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  const parsed = campaignSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const data = parsed.data;
  const values = {
    name: data.name,
    subject: data.subject,
    heading: data.heading,
    body: data.body,
    button_label: data.buttonLabel,
    button_url: data.buttonUrl,
    audience: data.kind === "broadcast" ? data.audience : {},
    trigger: data.kind === "automation" ? data.trigger : null,
    enabled: data.kind === "automation" && data.enabled,
    send_email: data.kind === "broadcast" || data.sendEmail,
    task_title: data.kind === "automation" ? data.taskTitle : null,
    task_assignee:
      data.kind === "automation" && data.taskTitle ? data.taskAssignee : null,
  };
  const supabase = await createClient();
  const { data: rows, error } = id
    ? await supabase
        .from("email_campaigns")
        .update(values)
        .eq("id", id)
        .select("id")
    : await supabase
        .from("email_campaigns")
        .insert({
          ...values,
          kind: data.kind,
          studio_id: access.context.studio.id,
        })
        .select("id");

  const saved = rows?.[0];

  if (error || !saved) {
    return {
      error: id
        ? "No se pudo guardar (un envío ya mandado no se puede cambiar)."
        : "No se pudo crear.",
    };
  }

  revalidateCampaigns(saved.id);
  return { ok: true, id: saved.id };
};

export const deleteCampaign = async (id: number): Promise<ActionResult> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("email_campaigns")
    .delete()
    .eq("id", id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo borrar (¿se está enviando ahora?)." };
  }

  revalidateCampaigns();
  return { ok: true };
};

/** Turns an automatic campaign on or off. */
export const setCampaignEnabled = async (
  id: number,
  enabled: boolean
): Promise<ActionResult> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("email_campaigns")
    .update({ enabled })
    .eq("id", id)
    .eq("kind", "automation")
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo cambiar." };
  }

  revalidateCampaigns(id);
  return { ok: true };
};

/** How many clients a one-off campaign would reach right now. */
export const countCampaignAudience = async (
  audience: unknown
): Promise<{ error: string } | { ok: true; count: AudienceCount }> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  const clients = await loadCampaignClients(
    createAdminClient(),
    access.context.studio.id
  );
  return {
    ok: true,
    count: countAudience(clients, toAudience(audience), Date.now()),
  };
};

// --- Preview and test ------------------------------------------------------------

const EXAMPLE_VARS = {
  nombre: "Ana",
  hijo: "Teo",
  edad: "6 meses",
  sesion: "Sesión de Teo",
};

const studioMail = async (studioId: number) => {
  const admin = createAdminClient();
  const { data } = await admin
    .from("studios")
    .select("name, whatsapp, postal_address, brand_logo_path")
    .eq("id", studioId)
    .single();

  return {
    name: data?.name ?? "Tu estudio",
    whatsapp: data?.whatsapp ?? null,
    postalAddress:
      data?.postal_address || "Tu dirección postal (Ajustes → Canales)",
    logoPath: data?.brand_logo_path ?? null,
  };
};

const draftEmail = (input: CampaignInput) => ({
  subject: String(input.subject ?? "").trim() || "(Sin asunto)",
  heading: String(input.heading ?? "").trim() || null,
  body: String(input.body ?? "").trim() || "(Escribe el texto del correo)",
  buttonLabel: String(input.buttonLabel ?? "").trim() || null,
  buttonUrl: String(input.buttonUrl ?? "").trim() || null,
});

/** The email as a client will see it, with example values. */
export const previewCampaign = async (
  input: CampaignInput
): Promise<{ error: string } | { ok: true; html: string; subject: string }> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  const rendered = await renderCampaignEmail(
    draftEmail(input),
    await studioMail(access.context.studio.id),
    EXAMPLE_VARS,
    "#"
  );
  return { ok: true, html: rendered.html, subject: rendered.subject };
};

/** Sends the draft to the member's own address, with example values. */
export const sendCampaignTest = async (
  input: CampaignInput
): Promise<{ error: string } | { ok: true; to: string }> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  const to = access.context.member.email;

  if (!to) {
    return { error: "Tu cuenta no tiene correo." };
  }

  const studio = await studioMail(access.context.studio.id);
  const rendered = await renderCampaignEmail(
    draftEmail(input),
    studio,
    EXAMPLE_VARS,
    "#"
  );
  const result = await sendEmail({
    fromName: studio.name,
    idempotencyKey: `campaign-test/${access.context.userId}/${Date.now()}`,
    html: rendered.html,
    text: rendered.text,
    subject: `[Prueba] ${rendered.subject}`,
    to,
  });

  if (result.status === "disabled") {
    return { error: "El envío de correos no está configurado." };
  }

  if (result.status === "failed") {
    return { error: `No se pudo enviar: ${result.message}` };
  }

  return { ok: true, to };
};

// --- Sending -------------------------------------------------------------------

/** Queues a one-off campaign and starts sending it after the response. */
export const sendBroadcast = async (
  id: number
): Promise<{ error: string } | { ok: true; queued: number }> => {
  const access = await requireCampaigns();

  if ("error" in access) {
    return access;
  }

  if (!campaignsCanSend()) {
    return { error: "El envío de correos no está configurado." };
  }

  const admin = createAdminClient();
  const studioId = access.context.studio.id;
  const [{ data: studio }, { data: campaign }] = await Promise.all([
    admin
      .from("studios")
      .select("email_campaigns_enabled")
      .eq("id", studioId)
      .single(),
    admin
      .from("email_campaigns")
      .select("id, kind, status, audience")
      .eq("id", id)
      .eq("studio_id", studioId)
      .maybeSingle(),
  ]);

  if (!studio?.email_campaigns_enabled) {
    return {
      error: "Enciende el canal de correo en Ajustes → Canales para enviar.",
    };
  }

  if (!campaign || campaign.kind !== "broadcast") {
    return { error: "Esa campaña no existe." };
  }

  if (campaign.status !== "draft") {
    return { error: "Esta campaña ya se envió." };
  }

  const queued = await queueBroadcast(admin, {
    id: campaign.id,
    studioId,
    audience: toAudience(campaign.audience),
  });

  after(async () => {
    await processPending(admin, { studioIds: [studioId], limit: 5000 });
    revalidateCampaigns(id);
  });

  revalidateCampaigns(id);
  return { ok: true, queued };
};

// --- Clients -------------------------------------------------------------------

/** Client asked by phone or in person: back to getting campaigns. */
export const resubscribeClient = async (
  clientId: number
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("clients.manage")) {
    return { error: "No tienes permiso para editar clientes." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clients")
    .update({ unsubscribed_at: null })
    .eq("id", clientId)
    .eq("studio_id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo cambiar." };
  }

  revalidatePath(`/clientes/${clientId}`);
  return { ok: true };
};
