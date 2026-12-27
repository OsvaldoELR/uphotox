import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { PlatformNoteTemplate } from "@repo/email/templates/platform-note";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { sendEmail } from "./email";
import { loadCallSettings } from "./setup-call-data";
import { FEEDBACK_SCORES } from "./tips";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * «Opinión de <estudio>»: what a member wrote in /opinion, to the Uphotox
 * team (the same addresses as the set-up calls). Replying reaches them.
 */
export const notifyFeedback = async (
  admin: Admin,
  input: {
    readonly email: string | null;
    readonly liked?: string;
    readonly missing?: string;
    readonly name: string | null;
    readonly score: number;
    readonly source?: string | null;
    readonly studioId: number;
    readonly studioName: string;
  }
) => {
  const settings = await loadCallSettings(admin);
  const [to, ...cc] = settings.notifyEmails;

  if (!to) {
    return;
  }

  const label =
    FEEDBACK_SCORES.find((item) => item.score === input.score)?.label ?? "";
  const result = await sendEmail({
    to,
    cc,
    fromName: "Uphotox",
    replyTo: input.email,
    subject: `Opinión de ${input.studioName}: ${input.score}/5`,
    idempotencyKey: `feedback/${input.studioId}/${Date.now()}`,
    react: (
      <PlatformNoteTemplate
        body={`${input.name || "Alguien"} de ${input.studioName} dejó su opinión sobre Uphotox.`}
        button={{
          label: "Ver el estudio",
          url: `${env.NEXT_PUBLIC_APP_URL}/admin/estudios/${input.studioId}`,
        }}
        details={[
          { label: "Nota", value: `${input.score}/5 · ${label}` },
          { label: "Le gusta", value: input.liked || "—" },
          { label: "Le falta", value: input.missing || "—" },
          { label: "Correo", value: input.email ?? "—" },
          ...(input.source ? [{ label: "Desde", value: input.source }] : []),
        ]}
        eyebrow="Opinión"
        heading={input.studioName}
        preview={`${input.score}/5 · ${input.studioName}`}
      />
    ),
  });

  if (result.status === "failed") {
    log.warn("Feedback: email failed", { message: result.message });
  }
};
