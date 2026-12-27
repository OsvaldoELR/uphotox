import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { PlatformNoteTemplate } from "@repo/email/templates/platform-note";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { sendEmail } from "./email";
import { parseIcs } from "./ics-import";
import {
  type CallSettings,
  callBusy,
  callCalendarFile,
  callHow,
  callWhen,
  toCallSettings,
} from "./setup-call";
import { SITE } from "./site";
import { formatWhatsapp, whatsappUrl } from "./whatsapp";

type Admin = ReturnType<typeof createAdminClient>;

export const loadCallSettings = async (admin: Admin): Promise<CallSettings> => {
  const { data, error } = await admin
    .from("platform_call_settings")
    .select(
      "enabled, hours, time_zone, minutes, min_notice_hours, max_days, meeting_url, notify_emails"
    )
    .eq("id", true)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return toCallSettings(data);
};

/**
 * Osvaldo's busy times from his Google Calendar's secret iCal address
 * (PLATFORM_CALENDAR_ICS_URL). A failure leaves them out (logged): the
 * booked calls still block their slots.
 */
const calendarEvents = async (settings: CallSettings, now: number) => {
  if (!env.PLATFORM_CALENDAR_ICS_URL) {
    return [];
  }

  try {
    const response = await fetch(env.PLATFORM_CALENDAR_ICS_URL, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return parseIcs(await response.text(), {
      fileName: "Osvaldo",
      now,
      timeZone: settings.timeZone,
    }).events;
  } catch (error) {
    log.warn("Setup call: could not read the calendar", {
      error: String(error),
    });
    return [];
  }
};

/** What takes the times: booked calls and the calendar's appointments. */
export const loadCallBusy = async (
  admin: Admin,
  settings: CallSettings,
  now: number
) => {
  const [{ data: calls }, events] = await Promise.all([
    admin
      .from("platform_calls")
      .select("starts_at, ends_at")
      .eq("status", "booked")
      .gte("ends_at", new Date(now).toISOString()),
    calendarEvents(settings, now),
  ]);

  return callBusy(calls ?? [], events);
};

export interface CallNotice {
  readonly call: {
    readonly endsAt: string;
    readonly id: number;
    readonly note: string | null;
    readonly phone: string | null;
    readonly startsAt: string;
  };
  readonly owner: { readonly email: string | null; readonly name: string };
  /** «día 3 de la prueba», «Ofertas, Formulario pendientes»… */
  readonly studio: {
    readonly id: number;
    readonly name: string;
    readonly summary: string;
    readonly timeZone: string;
  };
}

const appUrl = (path: string) => `${env.NEXT_PUBLIC_APP_URL}${path}`;

type CallKind = "booked" | "canceled";

/** The .ics of a booked call (none when canceled). */
const calendarFile = (
  settings: CallSettings,
  notice: CallNotice,
  kind: CallKind,
  text: { readonly description: string; readonly summary: string }
) =>
  kind === "booked"
    ? [
        {
          filename: "llamada-uphotox.ics",
          contentType: "text/calendar; charset=utf-8",
          content: callCalendarFile({
            id: notice.call.id,
            start: Date.parse(notice.call.startsAt),
            end: Date.parse(notice.call.endsAt),
            now: Date.now(),
            summary: text.summary,
            description: text.description,
            timeZone: settings.timeZone,
            url: settings.meetingUrl,
          }),
        },
      ]
    : [];

/** To the Uphotox team: first address in To, the rest in Cc. */
const emailTeam = (
  settings: CallSettings,
  notice: CallNotice,
  kind: CallKind
) => {
  const { call, owner, studio } = notice;
  const [to, ...cc] = settings.notifyEmails;

  if (!to) {
    return null;
  }

  const when = callWhen(call.startsAt, settings.timeZone);
  const who = owner.name || "La dueña";
  const phone = call.phone ? formatWhatsapp(call.phone) : "—";
  const studioUrl = appUrl(`/admin/estudios/${studio.id}`);
  const booked = kind === "booked";

  return sendEmail({
    to,
    cc,
    fromName: "Uphotox",
    replyTo: owner.email,
    subject: `${booked ? "Llamada agendada" : "Llamada cancelada"}: ${studio.name} · ${when}`,
    idempotencyKey: `setup-call-team/${kind}/${call.id}`,
    attachments: calendarFile(settings, notice, kind, {
      summary: `Llamada Uphotox · ${studio.name}`,
      description: [
        `${who} (${studio.name})`,
        call.phone ? `WhatsApp: ${phone}` : "",
        call.note ? `Quiere: ${call.note}` : "",
        studioUrl,
      ]
        .filter(Boolean)
        .join("\n"),
    }),
    react: (
      <PlatformNoteTemplate
        body={
          booked
            ? `${who} de ${studio.name} agendó una llamada de ${settings.minutes} minutos para dejar su estudio configurado.`
            : `${who} de ${studio.name} canceló la llamada.`
        }
        button={{ label: "Ver el estudio", url: studioUrl }}
        details={[
          { label: "Cuándo", value: `${when} (${settings.timeZone})` },
          { label: "Estudio", value: studio.name },
          { label: "Correo", value: owner.email ?? "—" },
          { label: "WhatsApp", value: phone },
          { label: "Cómo va", value: studio.summary },
          ...(call.note ? [{ label: "Quiere", value: call.note }] : []),
        ]}
        eyebrow={booked ? "Llamada agendada" : "Llamada cancelada"}
        heading={studio.name}
        preview={`${studio.name} · ${when}`}
        secondary={
          call.phone
            ? { label: "Escribirle por WhatsApp", url: whatsappUrl(call.phone) }
            : null
        }
      />
    ),
  });
};

/** To the owner: when (in the studio's zone) and how the call happens. */
const emailOwner = (
  settings: CallSettings,
  notice: CallNotice,
  kind: CallKind
) => {
  const { call, owner, studio } = notice;

  if (!owner.email) {
    return null;
  }

  const when = callWhen(call.startsAt, studio.timeZone);
  const how = callHow(settings.meetingUrl, call.phone);
  const hello = `Hola${owner.name ? ` ${owner.name}` : ""}:`;
  const booked = kind === "booked";

  return sendEmail({
    to: owner.email,
    fromName: "Osvaldo de Uphotox",
    replyTo: SITE.email,
    subject: booked
      ? `Tu llamada con Osvaldo: ${when}`
      : "Tu llamada con Osvaldo está cancelada",
    idempotencyKey: `setup-call-owner/${kind}/${call.id}`,
    attachments: calendarFile(settings, notice, kind, {
      summary: "Llamada con Osvaldo (Uphotox)",
      description: `Dejamos configurado tu estudio en Uphotox.\n${how}`,
    }),
    react: (
      <PlatformNoteTemplate
        body={
          booked
            ? `${hello}\n\nListo, ya tenemos llamada. En ${settings.minutes} minutos dejamos tu estudio configurado juntos.\n\nSi te sale algo, puedes cancelarla y agendar otra desde el mismo enlace.\n\nOsvaldo`
            : `${hello}\n\nTu llamada quedó cancelada. Si quieres, agenda otra cuando te venga bien.\n\nOsvaldo`
        }
        button={{
          label: booked ? "Ver mi llamada" : "Agendar otra",
          url: appUrl("/llamada"),
        }}
        details={
          booked
            ? [
                { label: "Cuándo", value: when },
                { label: "Cómo", value: how },
              ]
            : []
        }
        eyebrow={booked ? "Llamada agendada" : "Llamada cancelada"}
        preview={
          booked
            ? `Tu llamada con Osvaldo: ${when}`
            : "Tu llamada está cancelada"
        }
      />
    ),
  });
};

/**
 * «Llamada agendada» / «cancelada»: to the Uphotox team (with the studio's
 * data) and to the owner. Both carry the .ics when booked.
 */
export const notifyCall = async (
  settings: CallSettings,
  notice: CallNotice,
  kind: CallKind
) => {
  const results = await Promise.all([
    emailTeam(settings, notice, kind),
    emailOwner(settings, notice, kind),
  ]);

  if (results.some((result) => result?.status === "failed")) {
    log.warn("Setup call: an email failed", { callId: notice.call.id, kind });
  }

  return results.map((result) => result?.status ?? "skipped");
};
