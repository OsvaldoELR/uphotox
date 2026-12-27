"use server";

import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { notifyCourtesyDays } from "@/lib/courtesy-notify";
import { toModules, withRequirements } from "@/lib/permissions";
import { requirePlatformAdmin } from "@/lib/platform";
import type { ActionResult } from "../actions/boards";

const MAX_AI_CAP = 100_000;
const MAX_REASON_LENGTH = 300;

const accessSchema = z.object({
  studioId: z.number().int().positive(),
  // Unknown keys are dropped; the order is the catalog's; a module whose
  // required one is off is dropped too.
  modules: z
    .array(z.string())
    .max(10)
    .transform((keys) => withRequirements(toModules(keys))),
  aiLimit: z.number().min(0).max(MAX_AI_CAP).nullable(),
  paused: z.boolean(),
  reason: z.string().trim().max(MAX_REASON_LENGTH),
});

export type StudioAccessInput = z.input<typeof accessSchema>;

/**
 * Platform panel: modules, AI cap and pause of one studio. The SQL function
 * updates the studio and logs the change (platform_audit) in one
 * transaction; a save that changes nothing logs nothing.
 */
export const updateStudioAccess = async (
  input: StudioAccessInput
): Promise<ActionResult> => {
  const { admin, userId } = await requirePlatformAdmin();
  const parsed = accessSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error: `Revisa los datos: el tope va de 0 a ${MAX_AI_CAP} y el mensaje tiene como mucho ${MAX_REASON_LENGTH} caracteres.`,
    };
  }

  const { studioId, modules, aiLimit, paused, reason } = parsed.data;
  const { data, error } = await admin.rpc("platform_set_studio_access", {
    target_studio: studioId,
    actor: userId,
    new_modules: modules,
    // The generated types make every argument non-null; null = no cap.
    new_ai_limit: aiLimit as number,
    suspend: paused,
    reason,
  });

  if (error) {
    log.error("Platform access update failed", { studioId, error });
    return { error: "No se pudo guardar. Inténtalo de nuevo." };
  }

  if (!data) {
    return { error: "No se encontró el estudio." };
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/estudios/${studioId}`);
  return { ok: true };
};

const billingSchema = z.object({
  studioId: z.number().int().positive(),
  status: z.enum(["trialing", "comp"]),
  // YYYY-MM-DD: the trial ends at the end of that day (UTC, like the panel).
  trialEndsOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  // A longer trial: email the owner «Te regalamos N días más» (asks for its
  // opinion and offers the set-up call, lib/courtesy-notify.tsx).
  notify: z.boolean().optional(),
});

/**
 * Platform panel: put a studio on a free trial until a day, or make it a
 * courtesy (free) one. The SQL function refuses while the studio pays
 * through Stripe and logs the change in platform_audit.
 */
export const updateStudioBilling = async (
  input: z.input<typeof billingSchema>
): Promise<ActionResult> => {
  const { admin, userId } = await requirePlatformAdmin();
  const parsed = billingSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Revisa los datos." };
  }

  const { notify, studioId, status, trialEndsOn } = parsed.data;

  if (status === "trialing" && !trialEndsOn) {
    return { error: "Elige hasta qué día dura la prueba." };
  }

  const { data: before } = await admin
    .from("studios")
    .select("billing_status, trial_ends_at")
    .eq("id", studioId)
    .maybeSingle();

  const { data, error } = await admin.rpc("platform_set_studio_billing", {
    target_studio: studioId,
    actor: userId,
    new_status: status,
    // The generated types make every argument non-null.
    new_trial_ends_at: (trialEndsOn
      ? `${trialEndsOn}T23:59:59Z`
      : null) as string,
  });

  if (error) {
    if (error.code === "55000") {
      return {
        error: "Este estudio paga con Stripe: se gestiona desde Stripe.",
      };
    }

    log.error("Platform billing update failed", { studioId, error });
    return { error: "No se pudo guardar. Inténtalo de nuevo." };
  }

  if (!data) {
    return { error: "No se encontró el estudio." };
  }

  if (notify && status === "trialing" && trialEndsOn) {
    const newEnd = `${trialEndsOn}T23:59:59Z`;
    const previousEnd =
      before?.billing_status === "trialing" ? before.trial_ends_at : null;

    after(() =>
      notifyCourtesyDays(admin, { studioId, previousEnd, newEnd }).catch(
        (notifyError) => {
          log.error("Courtesy days: email failed", {
            studioId,
            error: String(notifyError),
          });
        }
      )
    );
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/estudios/${studioId}`);
  return { ok: true };
};

const assistantSchema = z.object({
  studioId: z.number().int().positive(),
  limit: z.number().int().min(0).max(100_000),
});

/**
 * Platform panel: questions per month to the help assistant («Ayuda»). The
 * SQL function sets it and logs the change in platform_audit.
 */
export const updateAssistantLimit = async (
  input: z.input<typeof assistantSchema>
): Promise<ActionResult> => {
  const { admin, userId } = await requirePlatformAdmin();
  const parsed = assistantSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "El tope va de 0 a 100 000 preguntas al mes." };
  }

  const { studioId, limit } = parsed.data;
  const { data, error } = await admin.rpc("platform_set_assistant_limit", {
    target_studio: studioId,
    actor: userId,
    new_limit: limit,
  });

  if (error) {
    log.error("Platform assistant limit update failed", { studioId, error });
    return { error: "No se pudo guardar. Inténtalo de nuevo." };
  }

  if (!data) {
    return { error: "No se encontró el estudio." };
  }

  revalidatePath(`/admin/estudios/${studioId}`);
  return { ok: true };
};
