import "server-only";

import { resend } from "@repo/email";
import type { ReactElement } from "react";
import { env } from "@/env";

/** Notifications are skipped (not failed) until Resend is configured. */
export const isEmailEnabled = () => Boolean(resend && env.RESEND_FROM);

type SendEmailInput = {
  /** Files (e.g. the .ics of a set-up call). */
  readonly attachments?: readonly {
    readonly content: string;
    readonly contentType?: string;
    readonly filename: string;
  }[];
  /** Copies (platform emails to the Uphotox team). */
  readonly cc?: readonly string[];
  /** Display name, e.g. the studio's name. The address is RESEND_FROM. */
  readonly fromName: string;
  /** `<event-type>/<entity-id>`: Resend drops repeats for 24h. */
  readonly idempotencyKey: string;
  readonly replyTo?: string | null;
  readonly subject: string;
  readonly to: string;
} & (
  | { readonly react: ReactElement }
  /** Already rendered (campaign previews and tests). */
  | { readonly html: string; readonly text: string }
);

export type SendEmailResult =
  | { status: "disabled" }
  | { status: "failed"; message: string }
  | { status: "sent"; id: string | undefined };

// The SDK returns { data, error } instead of throwing.
export const sendEmail = async (
  input: SendEmailInput
): Promise<SendEmailResult> => {
  const { attachments, cc, fromName, idempotencyKey, replyTo, subject, to } =
    input;
  if (!(resend && env.RESEND_FROM)) {
    return { status: "disabled" };
  }

  const name = fromName.replace(/["<>]/g, "").trim() || "Uphotox";
  const { data, error } = await resend.emails.send(
    {
      from: `${name} <${env.RESEND_FROM}>`,
      to,
      subject,
      ...("react" in input
        ? { react: input.react }
        : { html: input.html, text: input.text }),
      replyTo: replyTo ?? undefined,
      ...(cc && cc.length > 0 && { cc: [...cc] }),
      ...(attachments &&
        attachments.length > 0 && {
          attachments: attachments.map((file) => ({
            filename: file.filename,
            content: Buffer.from(file.content).toString("base64"),
            contentType: file.contentType,
          })),
        }),
    },
    { idempotencyKey }
  );

  if (error) {
    return { status: "failed", message: error.message };
  }

  return { status: "sent", id: data?.id };
};
