import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { PlatformNoteTemplate } from "@repo/email/templates/platform-note";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { sendEmail } from "./email";
import { type NoticeRow, pickNotice } from "./notices";
import { loadCallSettings } from "./setup-call-data";
import type { StudioContext } from "./studio";

export const NOTICE_COLUMNS =
  "id, kind, title, body, options, multiple, allow_other, button_label, button_path, audience, owners_only, studio_ids, starts_at, ends_at, repeat_days, enabled";

const viewerOf = (context: StudioContext) => ({
  studioId: context.studio.id,
  isOwner: context.member.role === "owner",
  billingStatus: context.studio.billing.status,
  modules: context.studio.modules,
});

/**
 * The Panel's card from Uphotox for this person, or null: the newest
 * notice that is live for the studio and not answered or put off.
 */
export const loadPanelNotice = async (
  context: StudioContext,
  now = Date.now()
): Promise<NoticeRow | null> => {
  const admin = createAdminClient();
  const [notices, answers, dismissals] = await Promise.all([
    admin.from("platform_notices").select(NOTICE_COLUMNS).eq("enabled", true),
    admin
      .from("platform_notice_answers")
      .select("notice_id, updated_at")
      .eq("user_id", context.userId),
    admin
      .from("platform_notice_dismissals")
      .select("notice_id, dismissed_at")
      .eq("user_id", context.userId),
  ]);

  if (notices.error) {
    log.error("Notices: could not read", { error: notices.error.message });
    return null;
  }

  return pickNotice(
    notices.data,
    viewerOf(context),
    {
      answeredAt: new Map(
        (answers.data ?? []).map((row) => [
          row.notice_id,
          Date.parse(row.updated_at),
        ])
      ),
      dismissedAt: new Map(
        (dismissals.data ?? []).map((row) => [
          row.notice_id,
          Date.parse(row.dismissed_at),
        ])
      ),
    },
    now
  );
};

/** One notice, only if it is live for this person (answering, hiding). */
export const loadLiveNotice = async (
  context: StudioContext,
  noticeId: number,
  now = Date.now()
) => {
  const { data } = await createAdminClient()
    .from("platform_notices")
    .select(NOTICE_COLUMNS)
    .eq("id", noticeId)
    .maybeSingle();

  return data &&
    pickNotice(
      [data],
      viewerOf(context),
      { answeredAt: new Map(), dismissedAt: new Map() },
      now
    )
    ? data
    : null;
};

/**
 * «Respuesta a un cartel»: an answer with text (an idea, or «Otra»), to the
 * Uphotox team (the set-up call addresses). Replying reaches the member.
 */
export const notifyNoticeAnswer = async (input: {
  readonly choices: readonly string[];
  readonly email: string | null;
  readonly name: string | null;
  readonly notice: Pick<NoticeRow, "id" | "title">;
  readonly studioId: number;
  readonly studioName: string;
  readonly text: string;
}) => {
  const settings = await loadCallSettings(createAdminClient());
  const [to, ...cc] = settings.notifyEmails;

  if (!to) {
    return;
  }

  const result = await sendEmail({
    to,
    cc,
    fromName: "Uphotox",
    replyTo: input.email,
    subject: `Idea de ${input.studioName}: ${input.text.slice(0, 60)}`,
    idempotencyKey: `notice-answer/${input.notice.id}/${input.studioId}/${Date.now()}`,
    react: (
      <PlatformNoteTemplate
        body={input.text}
        button={{
          label: "Ver las respuestas",
          url: `${env.NEXT_PUBLIC_APP_URL}/admin/carteles/${input.notice.id}`,
        }}
        details={[
          { label: "Cartel", value: input.notice.title },
          ...(input.choices.length > 0
            ? [{ label: "Marcó", value: input.choices.join(" · ") }]
            : []),
          {
            label: "Quién",
            value: `${input.name || "—"} (${input.email ?? "sin correo"})`,
          },
        ]}
        eyebrow="Respuesta a un cartel"
        heading={input.studioName}
        preview={input.text.slice(0, 90)}
      />
    ),
  });

  if (result.status === "failed") {
    log.warn("Notices: answer email failed", { message: result.message });
  }
};
