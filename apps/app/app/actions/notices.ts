"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { cleanAnswer } from "@/lib/notices";
import { loadLiveNotice, notifyNoticeAnswer } from "@/lib/notices-data";
import { requireStudio } from "@/lib/studio";

type Result = { ok: true } | { error: string };

const answerSchema = z.object({
  noticeId: z.number().int().positive(),
  choices: z.array(z.string().max(200)).max(20).optional(),
  text: z.string().max(4000).optional(),
});

/**
 * The Panel card: what the member marked or wrote. Checked against the
 * notice (only if it is live for them, only its own options); answering
 * again replaces it. Text goes to the Uphotox team by email.
 */
export const answerNotice = async (
  input: z.input<typeof answerSchema>
): Promise<Result> => {
  const context = await requireStudio();
  const parsed = answerSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Revisa tu respuesta." };
  }

  const notice = await loadLiveNotice(context, parsed.data.noticeId);

  if (!notice) {
    return { error: "Este cartel ya no está disponible." };
  }

  const answer = cleanAnswer(notice, parsed.data);

  if ("error" in answer) {
    return answer;
  }

  const { error } = await createAdminClient()
    .from("platform_notice_answers")
    .upsert(
      {
        notice_id: notice.id,
        studio_id: context.studio.id,
        user_id: context.userId,
        choices: answer.choices,
        text: answer.text,
      },
      { onConflict: "notice_id,user_id" }
    );

  if (error) {
    log.error("Notices: could not save an answer", { error: error.message });
    return { error: "No se pudo enviar. Inténtalo de nuevo." };
  }

  const { text } = answer;

  if (text) {
    after(() =>
      notifyNoticeAnswer({
        notice,
        text,
        choices: answer.choices,
        studioId: context.studio.id,
        studioName: context.studio.name,
        email: context.member.email,
        name: context.member.fullName,
      }).catch((notifyError) => {
        log.error("Notices: answer email failed", {
          error: String(notifyError),
        });
      })
    );
  }

  return { ok: true };
};

/** «Ahora no»: hides the card for the notice's repeat days. */
export const dismissNotice = async (noticeId: number): Promise<Result> => {
  const context = await requireStudio();

  if (!Number.isSafeInteger(noticeId)) {
    return { error: "No se pudo ocultar." };
  }

  const { error } = await createAdminClient()
    .from("platform_notice_dismissals")
    .upsert(
      {
        notice_id: noticeId,
        user_id: context.userId,
        dismissed_at: new Date().toISOString(),
      },
      { onConflict: "notice_id,user_id" }
    );

  if (error) {
    return { error: "No se pudo ocultar." };
  }

  revalidatePath("/");
  return { ok: true };
};
