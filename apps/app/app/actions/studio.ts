"use server";

import { auth } from "@repo/auth/server";
import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { createBoardFromTemplate } from "@/lib/boards";
import { isTimeZone } from "@/lib/dates";
import { requireStudio } from "@/lib/studio";
import { sendDueTips } from "@/lib/tips-data";
import { whatsappField } from "@/lib/whatsapp";

export interface StudioFormState {
  readonly error?: string;
  readonly name?: string;
  /** Set after a successful settings save. */
  readonly saved?: boolean;
  /** IANA zone dates are shown in (lib/dates.ts). */
  readonly timeZone?: string;
  readonly whatsapp?: string;
}

const studioSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Ponle un nombre a tu estudio.")
    .max(120, "Máximo 120 caracteres."),
  whatsapp: whatsappField,
  timeZone: z.string().optional(),
});

// An unknown zone is dropped (never blocks creating the studio): the
// current one, or the default, stays.
const readForm = (formData: FormData) => {
  const timeZone = formData.get("timezone");

  return {
    name: String(formData.get("name") ?? ""),
    whatsapp: String(formData.get("whatsapp") ?? ""),
    ...(typeof timeZone === "string" && isTimeZone(timeZone) && { timeZone }),
  };
};

/** Onboarding: creates the studio, its owner row and a first board. */
export const createStudio = async (
  _previous: StudioFormState,
  formData: FormData
): Promise<StudioFormState> => {
  const values = readForm(formData);
  const parsed = studioSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message, ...values };
  }

  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const supabase = await createClient();
  const { data: studioId, error } = await supabase.rpc("create_studio", {
    studio_name: parsed.data.name,
  });

  if (error?.code === "23505") {
    // Already belongs to a studio (e.g. double submit).
    redirect("/");
  }

  if (error) {
    return {
      error: "No se pudo crear el estudio. Inténtalo de nuevo.",
      ...values,
    };
  }

  // Optional details: if they fail the owner can set them later in Ajustes.
  if (parsed.data.whatsapp) {
    await supabase
      .from("studios")
      .update({ whatsapp: parsed.data.whatsapp })
      .eq("id", studioId);
  }

  // The owner's browser zone (sent by the onboarding form); a zone the
  // database does not know is refused and the default stays.
  if (parsed.data.timeZone) {
    await supabase
      .from("studios")
      .update({ timezone: parsed.data.timeZone })
      .eq("id", studioId);
  }

  const board = await createBoardFromTemplate(
    supabase,
    studioId,
    "Sesiones",
    "session"
  );

  // Uphotox's welcome (the day-0 onboarding tip), after the response.
  after(() =>
    sendDueTips(createAdminClient(), { studioId }).catch((tipError) => {
      log.error("Tips: welcome failed", { studioId, error: String(tipError) });
    })
  );

  redirect(board.boardId ? `/tableros/${board.boardId}` : "/tableros");
};

/** Ajustes: studio name and the WhatsApp linked from client emails. */
export const updateStudioSettings = async (
  _previous: StudioFormState,
  formData: FormData
): Promise<StudioFormState> => {
  const context = await requireStudio();
  const values = readForm(formData);

  if (!context.can("settings.manage")) {
    return {
      error: "No tienes permiso para cambiar los ajustes del estudio.",
      ...values,
    };
  }

  const parsed = studioSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message, ...values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("studios")
    .update({
      name: parsed.data.name,
      whatsapp: parsed.data.whatsapp,
      ...(parsed.data.timeZone && { timezone: parsed.data.timeZone }),
    })
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudieron guardar los ajustes.", ...values };
  }

  revalidatePath("/", "layout");
  return { saved: true, ...values };
};
