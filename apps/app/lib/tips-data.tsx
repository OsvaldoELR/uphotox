import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { PlatformNoteTemplate } from "@repo/email/templates/platform-note";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { daysLeft } from "./billing";
import { dailyReaches } from "./daily-reach";
import { dayKey, safeTimeZone } from "./dates";
import { sendEmail } from "./email";
import { SITE } from "./site";
import {
  dueTip,
  fillTip,
  firstName,
  getsTips,
  isTestAddress,
  type StudioProgress,
  studioDay,
  TIP_CATCH_UP_DAYS,
  TIP_MAX_DAY,
  tipLink,
} from "./tips";

type Admin = ReturnType<typeof createAdminClient>;

/** Who the onboarding emails come from (the owner's reply reaches him). */
export const TIP_SENDER = "Osvaldo de Uphotox";

export interface TipRow {
  readonly body: string;
  readonly button_label: string | null;
  readonly button_path: string | null;
  readonly condition: string;
  readonly day: number;
  readonly enabled: boolean;
  readonly heading: string | null;
  readonly id: number;
  readonly subject: string;
}

export interface TipSend {
  readonly clickedAt: string | null;
  readonly sentAt: string;
  readonly status: string;
  readonly tipId: number;
}

export interface NewStudio {
  readonly billing: {
    readonly billing_status: string;
    readonly current_period_end: string | null;
    readonly trial_ends_at: string | null;
  };
  readonly call: { readonly id: number; readonly startsAt: string } | null;
  readonly createdAt: string;
  readonly day: number;
  /** Gets tips (open, not courtesy, did not say no). */
  readonly gets: boolean;
  readonly id: number;
  readonly name: string;
  readonly ownerEmail: string | null;
  readonly ownerName: string;
  readonly progress: StudioProgress;
  readonly sends: readonly TipSend[];
  readonly timeZone: string;
  readonly tipsStoppedAt: string | null;
  readonly tipsToken: string;
  readonly whatsapp: string | null;
}

export const TIP_COLUMNS =
  "id, day, condition, subject, heading, body, button_label, button_path, enabled";

export const loadTips = async (admin: Admin) => {
  const { data, error } = await admin
    .from("platform_tips")
    .select(TIP_COLUMNS)
    .order("day")
    .order("id");

  if (error) {
    throw new Error(error.message);
  }

  return data as TipRow[];
};

const countBy = (rows: readonly { studio_id: number }[]) => {
  const counts = new Map<number, number>();

  for (const row of rows) {
    counts.set(row.studio_id, (counts.get(row.studio_id) ?? 0) + 1);
  }

  return counts;
};

/**
 * The studios still in their first month (not courtesy, not paused), with
 * what they have done, the tips they got and their set-up call. `studioId`
 * reads only that one, whatever its age.
 */
export const loadNewStudios = async (
  admin: Admin,
  now: number,
  options: { readonly studioId?: number } = {}
): Promise<NewStudio[]> => {
  let query = admin
    .from("studios")
    .select(
      "id, name, created_at, timezone, owner_id, whatsapp, brand_logo_path, modules, billing_status, trial_ends_at, current_period_end, suspended_at, tips_token, tips_stopped_at, owner:profiles!studios_owner_id_fkey(full_name, email)"
    )
    .neq("billing_status", "comp")
    .is("suspended_at", null)
    .order("created_at", { ascending: false });

  query = options.studioId
    ? query.eq("id", options.studioId)
    : query.gte(
        "created_at",
        new Date(
          now - (TIP_MAX_DAY + TIP_CATCH_UP_DAYS + 1) * 86_400_000
        ).toISOString()
      );

  const { data: studios, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  if (studios.length === 0) {
    return [];
  }

  const ids = studios.map((studio) => studio.id);
  const [stats, types, forms, sends, calls, signIns] = await Promise.all([
    admin.rpc("platform_studio_stats", {
      since: new Date(now).toISOString(),
    }),
    admin
      .from("session_types")
      .select("studio_id")
      .in("studio_id", ids)
      .is("archived_at", null),
    admin
      .from("booking_forms")
      .select("studio_id, enabled")
      .in("studio_id", ids),
    admin
      .from("platform_tip_sends")
      .select("studio_id, tip_id, sent_at, clicked_at, status")
      .in("studio_id", ids)
      .order("sent_at"),
    admin
      .from("platform_calls")
      .select("id, studio_id, starts_at")
      .in("studio_id", ids)
      .eq("status", "booked")
      .gte("starts_at", new Date(now - 3_600_000).toISOString())
      .order("starts_at"),
    Promise.all(
      studios.map(async (studio) => {
        const { data } = await admin.auth.admin.getUserById(studio.owner_id);
        return [studio.id, data.user?.last_sign_in_at ?? null] as const;
      })
    ),
  ]);

  const statsBy = new Map(
    (stats.data ?? []).map((row) => [row.studio_id, row])
  );
  const typesBy = countBy(types.data ?? []);
  const formBy = new Map(
    (forms.data ?? []).map((row) => [row.studio_id, row.enabled])
  );
  const signInBy = new Map(signIns);

  return studios.map((studio): NewStudio => {
    const row = statsBy.get(studio.id);
    const timeZone = safeTimeZone(studio.timezone);
    const call = (calls.data ?? []).find(
      (item) => item.studio_id === studio.id
    );
    const seen = [
      studio.created_at,
      row?.last_activity ?? null,
      signInBy.get(studio.id) ?? null,
    ]
      .filter((value): value is string => Boolean(value))
      .map((value) => Date.parse(value));

    return {
      id: studio.id,
      name: studio.name,
      createdAt: studio.created_at,
      timeZone,
      day: studioDay(studio.created_at, now, timeZone),
      ownerEmail: studio.owner?.email ?? null,
      ownerName: firstName(studio.owner?.full_name),
      whatsapp: studio.whatsapp,
      tipsToken: studio.tips_token,
      tipsStoppedAt: studio.tips_stopped_at,
      billing: studio,
      gets: getsTips(studio, now),
      call: call ? { id: call.id, startsAt: call.starts_at } : null,
      progress: {
        billingStatus: studio.billing_status,
        boards: Number(row?.boards ?? 0),
        callBooked: Boolean(call),
        cards: Number(row?.cards ?? 0),
        formEnabled: formBy.get(studio.id) ?? false,
        galleriesSent: Number(row?.galleries_sent ?? 0),
        hasLogo: Boolean(studio.brand_logo_path),
        lastSeenAt: Math.max(...seen),
        members: Number(row?.members ?? 1),
        modules: studio.modules,
        sessionTypes: typesBy.get(studio.id) ?? 0,
        whatsapp: Boolean(studio.whatsapp),
      },
      sends: (sends.data ?? [])
        .filter((send) => send.studio_id === studio.id)
        .map((send) => ({
          tipId: send.tip_id,
          sentAt: send.sent_at,
          clickedAt: send.clicked_at,
          status: send.status,
        })),
    };
  });
};

const appUrl = (path: string) => `${env.NEXT_PUBLIC_APP_URL}${path}`;

export type TipResult = "sent" | "already" | "failed" | "disabled";

/** What sending needs from a studio (a test send can make one up). */
export type TipRecipient = Pick<
  NewStudio,
  "billing" | "id" | "name" | "ownerEmail" | "ownerName" | "tipsToken"
> & { readonly progress: Pick<StudioProgress, "modules"> };

/** The send row, written before the email; null when it went already. */
const recordSend = async (admin: Admin, studioId: number, tipId: number) => {
  const { data, error } = await admin
    .from("platform_tip_sends")
    .insert({ tip_id: tipId, studio_id: studioId })
    .select("token")
    .single();

  if (error?.code === "23505") {
    return { status: "already" as const };
  }

  if (error) {
    log.error("Tips: could not record a send", { error: error.message });
    return { status: "failed" as const };
  }

  return { status: "recorded" as const, token: data.token };
};

/** The email of a tip for this studio (button through the click link). */
const tipEmail = (
  studio: TipRecipient,
  tip: TipRow,
  options: { readonly now: number; readonly token: string | null }
) => {
  const values = {
    name: studio.ownerName,
    studioName: studio.name,
    daysLeft:
      studio.billing.billing_status === "trialing"
        ? daysLeft(studio.billing, options.now)
        : null,
  };
  const link = tipLink(tip.button_path, studio.progress.modules);
  const subject = fillTip(tip.subject, values);
  const buttonUrl = options.token
    ? appUrl(`/consejos/ir/${options.token}`)
    : appUrl(link?.href ?? "/");

  return {
    subject,
    react: (
      <PlatformNoteTemplate
        body={fillTip(tip.body, values)}
        button={
          link && tip.button_label
            ? { label: tip.button_label, url: buttonUrl }
            : null
        }
        heading={tip.heading ? fillTip(tip.heading, values) : null}
        preview={subject}
        stopUrl={appUrl(`/consejos/baja/${studio.tipsToken}`)}
      />
    ),
  };
};

/**
 * Sends one tip to the studio's owner. The send row goes first (unique per
 * tip and studio), so two runs never send it twice; a failed or skipped
 * email removes it, so the tip can go another day. `test` sends a copy to
 * someone else (the platform admin) without counting it.
 */
export const sendTip = async (
  admin: Admin,
  studio: TipRecipient,
  tip: TipRow,
  options: { readonly now: number; readonly test?: { readonly to: string } }
): Promise<TipResult> => {
  const to = options.test?.to ?? studio.ownerEmail;

  if (!to) {
    return "failed";
  }

  if (options.test) {
    const email = tipEmail(studio, tip, { now: options.now, token: null });
    const result = await sendEmail({
      to,
      fromName: TIP_SENDER,
      replyTo: SITE.email,
      subject: `[Prueba] ${email.subject}`,
      idempotencyKey: `tip-test/${tip.id}/${studio.id}/${options.now}`,
      react: email.react,
    });
    return result.status;
  }

  const send = await recordSend(admin, studio.id, tip.id);

  if (send.status !== "recorded") {
    return send.status;
  }

  const email = tipEmail(studio, tip, { now: options.now, token: send.token });
  const result = await sendEmail({
    to,
    fromName: TIP_SENDER,
    replyTo: SITE.email,
    subject: email.subject,
    idempotencyKey: `tip/${tip.id}/${studio.id}`,
    react: email.react,
  });
  const rows = admin.from("platform_tip_sends");

  if (result.status === "sent") {
    await rows.update({ status: "sent" }).eq("token", send.token);
    return "sent";
  }

  await rows.delete().eq("token", send.token);

  if (result.status === "failed") {
    log.warn("Tips: email failed", {
      studioId: studio.id,
      tipId: tip.id,
      message: result.message,
    });
  }

  return result.status;
};

/** The tip a studio should get today, or null. */
export const tipForToday = (
  tips: readonly TipRow[],
  studio: NewStudio,
  now: number
) =>
  dueTip(tips, {
    day: studio.day,
    now,
    progress: studio.progress,
    sent: new Set(studio.sends.map((send) => send.tipId)),
    sentToday: studio.sends.some(
      (send) =>
        dayKey(send.sentAt, studio.timeZone) === dayKey(now, studio.timeZone)
    ),
  });

/**
 * Daily (cron/campaigns, 14:00 UTC) and right after sign-up (only that
 * studio): sends each new studio its tip of the day, if any.
 */
export const sendDueTips = async (
  admin: Admin,
  options: { readonly now?: number; readonly studioId?: number } = {}
) => {
  const now = options.now ?? Date.now();
  const [tips, studios] = await Promise.all([
    loadTips(admin),
    loadNewStudios(admin, now, { studioId: options.studioId }),
  ]);
  let sent = 0;

  for (const studio of studios) {
    if (
      !(studio.gets && studio.ownerEmail) ||
      (!options.studioId &&
        (isTestAddress(studio.ownerEmail) || !dailyReaches(studio.ownerEmail)))
    ) {
      continue;
    }

    const tip = tipForToday(tips, studio, now);

    if (tip && (await sendTip(admin, studio, tip, { now })) === "sent") {
      sent += 1;
    }
  }

  return sent;
};
