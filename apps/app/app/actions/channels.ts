"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { campaignsCanSend } from "@/lib/campaign-send";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

// Ajustes → Canales. Only email works today; WhatsApp, Instagram and
// Messenger are shown as coming (docs/plan-crm.md).

const emailChannelSchema = z.object({
  enabled: z.boolean(),
  postalAddress: z
    .string()
    .trim()
    .max(300, "Máximo 300 caracteres en la dirección."),
});

export const saveEmailChannel = async (
  input: z.input<typeof emailChannelSchema>
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: "No tienes permiso para cambiar los ajustes." };
  }

  const parsed = emailChannelSchema.safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }

  const { enabled, postalAddress } = parsed.data;

  if (enabled && !postalAddress) {
    return {
      error:
        "Escribe la dirección postal del estudio: la ley de EE. UU. (CAN-SPAM) pide ponerla en cada campaña.",
    };
  }

  if (enabled && !campaignsCanSend()) {
    return { error: "El envío de correos no está configurado en Uphotox." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("studios")
    .update({
      email_campaigns_enabled: enabled,
      postal_address: postalAddress || null,
    })
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar." };
  }

  revalidatePath("/ajustes", "layout");
  revalidatePath("/campanas", "layout");
  return { ok: true };
};
