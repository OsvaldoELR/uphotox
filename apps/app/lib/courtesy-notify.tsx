import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { PlatformNoteTemplate } from "@repo/email/templates/platform-note";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { formatInZone, safeTimeZone } from "./dates";
import { sendEmail } from "./email";
import { SITE } from "./site";
import { extraDays, firstName } from "./tips";
import { TIP_SENDER } from "./tips-data";

type Admin = ReturnType<typeof createAdminClient>;

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };

/**
 * «Te regalamos N días más»: the platform admin lengthened a studio's
 * trial (billing form, «Avisarle por correo»). Asks for its opinion and
 * offers the set-up call. From Osvaldo; replying reaches him.
 */
export const notifyCourtesyDays = async (
  admin: Admin,
  input: {
    readonly newEnd: string;
    readonly previousEnd: string | null;
    readonly studioId: number;
  }
) => {
  const { data: studio } = await admin
    .from("studios")
    .select(
      "name, timezone, created_at, owner:profiles!studios_owner_id_fkey(full_name, email)"
    )
    .eq("id", input.studioId)
    .maybeSingle();
  const email = studio?.owner?.email;

  if (!(studio && email)) {
    return "skipped";
  }

  const days = extraDays({
    createdAt: studio.created_at,
    newEnd: input.newEnd,
    now: Date.now(),
    previousEnd: input.previousEnd,
  });

  if (days < 1) {
    return "skipped";
  }

  const name = firstName(studio.owner?.full_name);
  const until = formatInZone(input.newEnd, safeTimeZone(studio.timezone), DAY);
  const daysText = days === 1 ? "1 día más" : `${days} días más`;
  const result = await sendEmail({
    to: email,
    fromName: TIP_SENDER,
    replyTo: SITE.email,
    subject: `Te regalamos ${daysText} de Uphotox`,
    idempotencyKey: `courtesy-days/${input.studioId}/${input.newEnd}`,
    react: (
      <PlatformNoteTemplate
        body={`Hola${name ? ` ${name}` : ""}:\n\nPara que puedas probar Uphotox con calma en ${studio.name}, te regalo ${daysText} de cortesía: tu prueba sigue hasta el ${until}. No tienes que hacer nada.\n\nA cambio te pido un favor: cuéntame cómo te va. Son dos preguntas y una nota, y me ayudan a mejorar Uphotox para estudios como el tuyo.\n\nY si prefieres que lo dejemos configurado juntos, agenda 15 minutos conmigo: sé lo confuso que puede ser empezar.\n\nOsvaldo`}
        button={{
          label: "Darte mi opinión",
          url: `${env.NEXT_PUBLIC_APP_URL}/opinion?de=cortesia`,
        }}
        eyebrow="Días de cortesía"
        heading={`${daysText}, de regalo`}
        preview={`Tu prueba sigue hasta el ${until}`}
        secondary={{
          label: "Agendar una llamada de 15 minutos",
          url: `${env.NEXT_PUBLIC_APP_URL}/llamada`,
        }}
      />
    ),
  });

  if (result.status === "failed") {
    log.warn("Courtesy days: email failed", {
      studioId: input.studioId,
      message: result.message,
    });
  }

  return result.status;
};
