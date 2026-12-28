import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { DeliveryReadyTemplate } from "@repo/email/templates/delivery-ready";
import { log } from "@repo/observability/log";
import { brandAssetUrl } from "./brand-assets";
import { dailyReaches } from "./daily-reach";
import { safeTimeZone } from "./dates";
import {
  DELIVERY_REMINDER_DAYS,
  deadlineLabel,
  deliveryState,
  isReminderDue,
} from "./delivery";
import { clientDeliveryUrl } from "./delivery-link";
import { isEmailEnabled, sendEmail } from "./email";
import { moduleAvailable } from "./permissions";
import { whatsappUrl } from "./whatsapp";

type AdminClient = ReturnType<typeof createAdminClient>;

const NAME_SPLIT = /\s+/;
const DAY_MS = 86_400_000;
/** Reminders per run: far above a normal day, inside the job's time. */
const MAX_REMINDERS = 200;

const firstName = (fullName: string) =>
  fullName.trim().split(NAME_SPLIT)[0] ?? "";

/** Emails the client their link and logs it in the card's history. */
const sendDeliveryEmail = async (
  admin: AdminClient,
  deliveryId: number,
  key: string,
  reminder: boolean
) => {
  const { data: delivery } = await admin
    .from("deliveries")
    .select(
      "id, studio_id, card_id, token, status, expires_at, purged_at, photos:delivery_photos(count), studio:studios(name, whatsapp, timezone, brand_logo_path, owner:profiles!studios_owner_id_fkey(email)), card:cards!deliveries_card_id_studio_id_fkey(title, client:clients(full_name, email))"
    )
    .eq("id", deliveryId)
    .not("photos.uploaded_at", "is", null)
    .maybeSingle();
  const client = delivery?.card?.client;
  const photoCount = delivery?.photos[0]?.count ?? 0;

  if (
    !(delivery?.studio && delivery.card && client?.email && photoCount > 0) ||
    deliveryState({
      status: delivery.status,
      expiresAt: delivery.expires_at,
      purgedAt: delivery.purged_at,
    }) !== "open"
  ) {
    return false;
  }

  const { studio, card } = delivery;
  const deadline = deadlineLabel(
    delivery.expires_at as string,
    safeTimeZone(studio.timezone)
  );
  const result = await sendEmail({
    fromName: studio.name,
    to: client.email,
    replyTo: studio.owner?.email,
    subject: reminder
      ? `Tienes hasta el ${deadline} para descargar tus fotos · ${studio.name}`
      : `Tus fotos están listas · ${studio.name}`,
    idempotencyKey: `delivery/${delivery.id}/${key}`,
    react: (
      <DeliveryReadyTemplate
        clientName={firstName(client.full_name)}
        deadline={deadline}
        deliveryUrl={clientDeliveryUrl(delivery.token)}
        logoUrl={brandAssetUrl(studio.brand_logo_path)}
        photoCount={photoCount}
        reminder={reminder}
        sessionTitle={card.title}
        studioName={studio.name}
        whatsappUrl={
          studio.whatsapp
            ? whatsappUrl(
                studio.whatsapp,
                `Hola ${studio.name}, soy ${client.full_name}. Te escribo por mis fotos de «${card.title}».`
              )
            : null
        }
      />
    ),
  });

  if (result.status !== "disabled") {
    const recipient = `Cliente ${client.email}`;
    await admin.from("card_events").insert({
      studio_id: delivery.studio_id,
      card_id: delivery.card_id,
      kind: result.status === "sent" ? "email_sent" : "email_failed",
      detail:
        result.status === "sent"
          ? recipient
          : `${recipient}: ${result.message}`.slice(0, 500),
    });
  }

  return result.status === "sent";
};

/** «Tus fotos están listas»: runs after the studio sends the delivery. */
export const emailDeliveryReady = async (
  deliveryId: number,
  sendId: string
) => {
  if (!isEmailEnabled()) {
    return;
  }

  try {
    await sendDeliveryEmail(
      createAdminClient(),
      deliveryId,
      `ready/${sendId}`,
      false
    );
  } catch (error) {
    log.error("Delivery ready email failed", {
      deliveryId,
      error: String(error),
    });
  }
};

/**
 * Daily (/api/cron/campaigns): reminds the clients whose link closes within
 * DELIVERY_REMINDER_DAYS and who have not downloaded anything. Each one is
 * marked first (`reminded_at`), so two runs never write to the same client.
 */
export const sendDeliveryReminders = async (
  admin: AdminClient,
  now = new Date()
) => {
  if (!isEmailEnabled()) {
    return 0;
  }

  const { data, error } = await admin
    .from("deliveries")
    .select(
      "id, status, sent_at, expires_at, purged_at, downloaded_at, reminded_at, studio:studios(modules, suspended_at, billing_status, trial_ends_at, current_period_end, owner:profiles!studios_owner_id_fkey(email))"
    )
    .eq("status", "sent")
    .is("purged_at", null)
    .is("downloaded_at", null)
    .is("reminded_at", null)
    .gt("expires_at", now.toISOString())
    .lte(
      "expires_at",
      new Date(now.getTime() + DELIVERY_REMINDER_DAYS * DAY_MS).toISOString()
    )
    .order("expires_at")
    .limit(MAX_REMINDERS);

  if (error) {
    throw new Error(`Could not read deliveries to remind: ${error.message}`);
  }

  let sent = 0;

  for (const delivery of data) {
    const due = isReminderDue(
      {
        status: delivery.status,
        expiresAt: delivery.expires_at,
        purgedAt: delivery.purged_at,
        downloadedAt: delivery.downloaded_at,
        remindedAt: delivery.reminded_at,
      },
      now
    );

    if (
      !(
        due &&
        moduleAvailable(delivery.studio, "deliveries", "public") &&
        dailyReaches(delivery.studio.owner?.email)
      )
    ) {
      continue;
    }

    const { data: claimed } = await admin
      .from("deliveries")
      .update({ reminded_at: now.toISOString() })
      .eq("id", delivery.id)
      .is("reminded_at", null)
      .is("downloaded_at", null)
      .select("id");

    if (!claimed?.length) {
      continue;
    }

    try {
      const done = await sendDeliveryEmail(
        admin,
        delivery.id,
        `reminder/${delivery.expires_at}`,
        true
      );
      sent += done ? 1 : 0;
    } catch (sendError) {
      log.error("Delivery reminder failed", {
        deliveryId: delivery.id,
        error: String(sendError),
      });
    }
  }

  return sent;
};
