import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { resend } from "@repo/email";
import { keys as emailKeys } from "@repo/email/keys";
import { render } from "@repo/email/render";
import { CampaignTemplate } from "@repo/email/templates/campaign";
import { log } from "@repo/observability/log";
import { createElement } from "react";
import { env } from "@/env";
import { firmSessionAt } from "./booking-deposit";
import { brandAssetUrl } from "./brand-assets";
import {
  type Audience,
  type CampaignClient,
  canReceive,
  fillTemplate,
  firstChild,
  firstName,
  matchesAudience,
  occurrences,
  toTrigger,
} from "./campaigns";
import { zonedTimeToIso } from "./dates";
import { moduleAvailable } from "./permissions";
import { whatsappUrl } from "./whatsapp";

// Sending of the studios' campaigns (docs/plan-crm.md). Runs with the admin
// client: callers check the member's permission first (actions) or the
// cron secret (daily job). Every query is scoped to one studio.

type Admin = ReturnType<typeof createAdminClient>;

const PAGE = 1000;
const INSERT_CHUNK = 500;
/** Resend's batch endpoint takes up to 100 emails. */
const BATCH = 100;
/** Resend allows a few requests a second per team. */
const PAUSE_MS = 600;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

export interface Recipient extends CampaignClient {
  readonly emailToken: string;
}

/** Every client of the studio with what campaigns filter on. */
export const loadCampaignClients = async (
  admin: Admin,
  studioId: number
): Promise<Recipient[]> => {
  const clients: Recipient[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from("clients")
      .select(
        "id, full_name, email, unsubscribed_at, email_token, tags:client_tags(name), people:client_people(id, name, relation, birth_date), cards(id, title, stage_id, session_type_id, session_at, session_pending, hold_until, stage_entered_at)"
      )
      .eq("studio_id", studioId)
      .order("id")
      .range(from, from + PAGE - 1);

    if (error) {
      throw new Error(error.message);
    }

    for (const row of data) {
      clients.push({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        unsubscribed: Boolean(row.unsubscribed_at),
        emailToken: row.email_token,
        tags: row.tags.map((tag) => tag.name),
        people: row.people.map((person) => ({
          id: person.id,
          name: person.name,
          relation: person.relation,
          birthDate: person.birth_date,
        })),
        cards: row.cards.map((card) => ({
          id: card.id,
          title: card.title,
          stageId: card.stage_id,
          sessionTypeId: card.session_type_id,
          sessionAt: firmSessionAt(card),
          holdUntil: card.hold_until,
          sessionPending: card.session_pending,
          stageEnteredAt: card.stage_entered_at,
        })),
      });
    }

    if (data.length < PAGE) {
      return clients;
    }
  }
};

export interface AudienceCount {
  readonly matching: number;
  /** Matching clients who will get it. */
  readonly reachable: number;
  readonly sample: string[];
  readonly unsubscribed: number;
  readonly withoutEmail: number;
}

export const countAudience = (
  clients: readonly Recipient[],
  audience: Audience,
  now: number
): AudienceCount => {
  const matching = clients.filter((client) =>
    matchesAudience(client, audience, now)
  );
  const reachable = matching.filter(canReceive);

  return {
    matching: matching.length,
    reachable: reachable.length,
    withoutEmail: matching.filter((client) => !client.email).length,
    unsubscribed: matching.filter(
      (client) => client.email && client.unsubscribed
    ).length,
    sample: reachable.slice(0, 6).map((client) => client.fullName),
  };
};

interface SendRow {
  readonly campaign_id: number;
  readonly client_id: number;
  readonly email: string;
  readonly occurrence: string;
  readonly studio_id: number;
  readonly vars: Record<string, string>;
}

/** Queues rows; one per campaign, client and occurrence, ever. */
const queueRows = async (admin: Admin, rows: readonly SendRow[]) => {
  for (let index = 0; index < rows.length; index += INSERT_CHUNK) {
    const { error } = await admin
      .from("email_campaign_sends")
      .upsert(rows.slice(index, index + INSERT_CHUNK), {
        onConflict: "campaign_id,client_id,occurrence",
        ignoreDuplicates: true,
      });

    if (error) {
      throw new Error(error.message);
    }
  }
};

/** Queues a one-off campaign for everyone its audience picks now. */
export const queueBroadcast = async (
  admin: Admin,
  campaign: {
    readonly audience: Audience;
    readonly id: number;
    readonly studioId: number;
  }
) => {
  const clients = await loadCampaignClients(admin, campaign.studioId);
  const now = Date.now();
  const rows = clients
    .filter(
      (client) =>
        canReceive(client) && matchesAudience(client, campaign.audience, now)
    )
    .map((client) => ({
      studio_id: campaign.studioId,
      campaign_id: campaign.id,
      client_id: client.id,
      email: client.email as string,
      occurrence: "",
      vars: { hijo: firstChild(client) },
    }));

  await queueRows(admin, rows);
  await admin
    .from("email_campaigns")
    .update({ status: "sending", sent_at: new Date().toISOString() })
    .eq("id", campaign.id)
    .eq("studio_id", campaign.studioId);

  return rows.length;
};

interface AutomationRow {
  readonly id: number;
  readonly send_email: boolean;
  readonly task_assignee: string | null;
  readonly task_title: string | null;
  readonly trigger: unknown;
}

/** The emails and tasks one automation makes today. */
const automationRows = (
  automation: AutomationRow,
  clients: readonly Recipient[],
  studio: {
    readonly dueAt: string | null;
    readonly emailOn: boolean;
    readonly id: number;
    readonly name: string;
    readonly ownerId: string;
    readonly timeZone: string;
  },
  today: string
) => {
  const emails: SendRow[] = [];
  const tasks: TaskRow[] = [];
  const trigger = toTrigger(automation.trigger);
  const emailing = automation.send_email && studio.emailOn;
  const taskTitle = automation.task_title;

  if (!(trigger && (emailing || taskTitle))) {
    return { emails, tasks };
  }

  for (const client of clients) {
    const reachable = emailing && canReceive(client);

    if (!(reachable || taskTitle)) {
      continue;
    }

    for (const occurrence of occurrences(
      trigger,
      client,
      today,
      studio.timeZone
    )) {
      const vars = { hijo: firstChild(client), ...occurrence.vars };

      if (reachable) {
        emails.push({
          studio_id: studio.id,
          campaign_id: automation.id,
          client_id: client.id,
          email: client.email as string,
          occurrence: occurrence.key,
          vars,
        });
      }

      if (taskTitle) {
        tasks.push({
          studio_id: studio.id,
          campaign_id: automation.id,
          client_id: client.id,
          card_id: occurrence.cardId ?? null,
          occurrence: occurrence.key,
          title: fillTemplate(taskTitle, {
            ...vars,
            nombre: firstName(client.fullName),
            estudio: studio.name,
          }).slice(0, 200),
          assigned_to: automation.task_assignee ?? studio.ownerId,
          due_at: studio.dueAt,
        });
      }
    }
  }

  return { emails, tasks };
};

/**
 * What the studio's automations pick today (and the days the job may have
 * missed: CATCH_UP_DAYS): an email queued for each client who can receive
 * it (only while the email channel is on) and/or a task. Each campaign,
 * client and occurrence happens once: repeats are ignored.
 */
export const queueAutomations = async (
  admin: Admin,
  studio: {
    readonly id: number;
    /** Email channel on and email configured: emails are queued. */
    readonly emailOn: boolean;
    readonly name: string;
    /** Gets the tasks of automations without an assignee. */
    readonly ownerId: string;
    readonly timeZone: string;
  },
  today: string
) => {
  const { data: automations, error } = await admin
    .from("email_campaigns")
    .select("id, trigger, send_email, task_title, task_assignee")
    .eq("studio_id", studio.id)
    .eq("kind", "automation")
    .eq("enabled", true);

  if (error) {
    throw new Error(error.message);
  }

  if (!automations.length) {
    return { emails: 0, tasks: 0 };
  }

  const clients = await loadCampaignClients(admin, studio.id);
  // Tasks are for today, the whole day (00:00 in the studio's zone).
  const dueAt = zonedTimeToIso(`${today}T00:00`, studio.timeZone);
  const emails: SendRow[] = [];
  const tasks: TaskRow[] = [];

  for (const automation of automations) {
    const rows = automationRows(
      automation,
      clients,
      { ...studio, dueAt },
      today
    );
    emails.push(...rows.emails);
    tasks.push(...rows.tasks);
  }

  await queueRows(admin, emails);
  await insertTasks(admin, tasks);
  return { emails: emails.length, tasks: tasks.length };
};

interface TaskRow {
  readonly assigned_to: string;
  readonly campaign_id: number;
  readonly card_id: number | null;
  readonly client_id: number;
  readonly due_at: string | null;
  readonly occurrence: string;
  readonly studio_id: number;
  readonly title: string;
}

/** An automation's tasks; one per campaign, client and occurrence, ever. */
const insertTasks = async (admin: Admin, rows: readonly TaskRow[]) => {
  for (let index = 0; index < rows.length; index += INSERT_CHUNK) {
    const { error } = await admin
      .from("tasks")
      .upsert(rows.slice(index, index + INSERT_CHUNK), {
        onConflict: "campaign_id,client_id,occurrence",
        ignoreDuplicates: true,
      });

    if (error) {
      throw new Error(error.message);
    }
  }
};

// --- Sending -------------------------------------------------------------------

export interface CampaignEmail {
  readonly body: string;
  readonly buttonLabel: string | null;
  readonly buttonUrl: string | null;
  readonly heading: string | null;
  readonly subject: string;
}

export interface StudioMail {
  readonly logoPath: string | null;
  readonly name: string;
  readonly postalAddress: string;
  readonly whatsapp: string | null;
}

/** Subject, HTML and text of one email, with the client's values. */
export const renderCampaignEmail = async (
  campaign: CampaignEmail,
  studio: StudioMail,
  vars: Readonly<Record<string, string>>,
  unsubscribeUrl: string
) => {
  const values = { ...vars, estudio: studio.name };
  const subject = fillTemplate(campaign.subject, values).slice(0, 300);
  const element = createElement(CampaignTemplate, {
    body: fillTemplate(campaign.body, values),
    button:
      campaign.buttonLabel && campaign.buttonUrl
        ? { label: campaign.buttonLabel, url: campaign.buttonUrl }
        : null,
    heading: campaign.heading ? fillTemplate(campaign.heading, values) : null,
    logoUrl: brandAssetUrl(studio.logoPath),
    postalAddress: studio.postalAddress,
    preview: subject,
    studioName: studio.name,
    unsubscribeUrl,
    whatsappUrl: studio.whatsapp ? whatsappUrl(studio.whatsapp) : null,
  });

  return {
    subject,
    html: await render(element),
    text: await render(element, { plainText: true }),
  };
};

export const unsubscribePageUrl = (token: string) =>
  `${env.NEXT_PUBLIC_APP_URL}/baja/${token}`;

const oneClickUrl = (token: string) =>
  `${env.NEXT_PUBLIC_APP_URL}/api/baja/${token}`;

/** Sender of campaigns: the studio's name at the marketing address. */
export const campaignSender = (studioName: string) => {
  const { RESEND_FROM, RESEND_MARKETING_FROM } = emailKeys();
  const address = RESEND_MARKETING_FROM ?? RESEND_FROM;
  const name = studioName.replace(/["<>]/g, "").trim() || "Uphotox";
  return address ? `${name} <${address}>` : null;
};

export const campaignsCanSend = () => Boolean(resend && campaignSender("x"));

export interface ProcessResult {
  readonly failed: number;
  /** Resend refused for today (plan limit): the rest wait for tomorrow. */
  readonly limited: boolean;
  readonly sent: number;
  readonly skipped: number;
}

const QUOTA_ERRORS = /quota|rate_limit|daily|too many/i;

const PENDING_COLUMNS =
  "id, campaign_id, email, vars, client:clients!email_campaign_sends_client_id_studio_id_fkey(full_name, email_token, unsubscribed_at), campaign:email_campaigns!email_campaign_sends_campaign_id_studio_id_fkey(kind, enabled, send_email, subject, heading, body, button_label, button_url), studio:studios(name, whatsapp, postal_address, brand_logo_path, email_campaigns_enabled, modules, suspended_at, billing_status, trial_ends_at, current_period_end)";

const loadPending = async (
  admin: Admin,
  limit: number,
  studioIds?: readonly number[]
) => {
  let query = admin
    .from("email_campaign_sends")
    .select(PENDING_COLUMNS)
    .eq("status", "pending")
    .order("id")
    .limit(limit);

  if (studioIds) {
    query = query.in("studio_id", studioIds);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return data;
};

type PendingRow = Awaited<ReturnType<typeof loadPending>>[number];

interface ReadyEmail {
  readonly email: string;
  readonly from: string;
  readonly html: string;
  readonly id: number;
  readonly subject: string;
  readonly text: string;
  readonly token: string;
}

type Prepared =
  | { readonly kind: "ready"; readonly email: ReadyEmail }
  | { readonly kind: "skip"; readonly reason: string }
  | { readonly kind: "wait" };

const CHANNEL_OFF = "Canal de correo o campaña apagados.";
const UNSUBSCRIBED = "El cliente se dio de baja de las campañas.";

/** What to do with one queued email, rendered when it can go. */
const prepare = async (row: PendingRow): Promise<Prepared> => {
  const { campaign, client, studio } = row;

  if (!(studio && campaign)) {
    return { kind: "wait" };
  }

  const channelOn =
    studio.email_campaigns_enabled &&
    Boolean(studio.postal_address) &&
    moduleAvailable(studio, "campaigns");

  if (
    !(channelOn && campaign.send_email && campaign.subject && campaign.body) ||
    (campaign.kind === "automation" && !campaign.enabled)
  ) {
    return { kind: "skip", reason: CHANNEL_OFF };
  }

  if (!client || client.unsubscribed_at) {
    return { kind: "skip", reason: UNSUBSCRIBED };
  }

  const from = campaignSender(studio.name);

  if (!from) {
    return { kind: "wait" };
  }

  const rendered = await renderCampaignEmail(
    {
      subject: campaign.subject,
      heading: campaign.heading,
      body: campaign.body,
      buttonLabel: campaign.button_label,
      buttonUrl: campaign.button_url,
    },
    {
      name: studio.name,
      whatsapp: studio.whatsapp,
      postalAddress: studio.postal_address ?? "",
      logoPath: studio.brand_logo_path,
    },
    {
      ...((row.vars ?? {}) as Record<string, string>),
      nombre: firstName(client.full_name),
    },
    unsubscribePageUrl(client.email_token)
  );

  return {
    kind: "ready",
    email: {
      id: row.id,
      email: row.email,
      from,
      token: client.email_token,
      ...rendered,
    },
  };
};

/** Sends up to 100 emails in one call and records each result. */
const sendChunk = async (
  admin: Admin,
  chunk: readonly ReadyEmail[]
): Promise<"sent" | "failed" | "limited"> => {
  if (!resend) {
    return "limited";
  }

  const { data, error } = await resend.batch.send(
    chunk.map((email) => ({
      from: email.from,
      to: email.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: {
        "List-Unsubscribe": `<${oneClickUrl(email.token)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    })),
    {
      idempotencyKey: `campaign-sends/${chunk[0]?.id}-${chunk.at(-1)?.id}-${chunk.length}`,
    }
  );

  if (error) {
    const message = `${error.name}: ${error.message}`.slice(0, 500);

    if (QUOTA_ERRORS.test(message)) {
      // Left pending: the next run (or tomorrow's job) sends them.
      log.warn("Campaigns: Resend limit reached", { message });
      return "limited";
    }

    await admin
      .from("email_campaign_sends")
      .update({ status: "failed", error: message })
      .in(
        "id",
        chunk.map((email) => email.id)
      );
    return "failed";
  }

  const sentAt = new Date().toISOString();
  const ids = data?.data ?? [];

  await Promise.all(
    chunk.map((email, position) =>
      admin
        .from("email_campaign_sends")
        .update({
          status: "sent",
          sent_at: sentAt,
          subject: email.subject,
          resend_id: ids[position]?.id ?? null,
        })
        .eq("id", email.id)
    )
  );
  return "sent";
};

const skipRows = async (admin: Admin, ids: number[], reason: string) => {
  if (ids.length) {
    await admin
      .from("email_campaign_sends")
      .update({ status: "skipped", error: reason })
      .in("id", ids);
  }
};

/**
 * Sends queued emails (oldest first), at most `limit`, optionally of some
 * studios. A client who unsubscribed meanwhile, or a studio whose channel or
 * module is off, is skipped, not sent.
 */
export const processPending = async (
  admin: Admin,
  {
    limit = 1000,
    studioIds,
  }: { limit?: number; studioIds?: readonly number[] } = {}
): Promise<ProcessResult> => {
  const result = { sent: 0, failed: 0, skipped: 0, limited: false };

  if (!resend) {
    return result;
  }

  const rows = await loadPending(admin, limit, studioIds);
  const ready: ReadyEmail[] = [];
  const skipped = new Map<string, number[]>();

  for (const row of rows) {
    const prepared = await prepare(row);

    if (prepared.kind === "ready") {
      ready.push(prepared.email);
    } else if (prepared.kind === "skip") {
      skipped.set(prepared.reason, [
        ...(skipped.get(prepared.reason) ?? []),
        row.id,
      ]);
    }
  }

  for (const [reason, ids] of skipped) {
    result.skipped += ids.length;
    await skipRows(admin, ids, reason);
  }

  for (let index = 0; index < ready.length; index += BATCH) {
    if (index > 0) {
      await sleep(PAUSE_MS);
    }

    const chunk = ready.slice(index, index + BATCH);
    const outcome = await sendChunk(admin, chunk);

    if (outcome === "limited") {
      result.limited = true;
      break;
    }

    result[outcome] += chunk.length;
  }

  await finishBroadcasts(admin, [
    ...new Set(rows.map((row) => row.campaign_id)),
  ]);

  return result;
};

/** One-off campaigns with nothing left in the queue are «sent». */
const finishBroadcasts = async (admin: Admin, campaignIds: number[]) => {
  for (const id of campaignIds) {
    const { count } = await admin
      .from("email_campaign_sends")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", id)
      .eq("status", "pending");

    if (count === 0) {
      await admin
        .from("email_campaigns")
        .update({ status: "sent" })
        .eq("id", id)
        .eq("kind", "broadcast")
        .eq("status", "sending");
    }
  }
};
