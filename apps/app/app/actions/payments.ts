"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { env } from "@/env";
import type { PaymentsStatus } from "@/lib/payments";
import {
  accountSessionSecret,
  createStudioAccount,
  syncPaymentsStatus,
} from "@/lib/stripe-connect";
import { getStudioContext, type StudioContext } from "@/lib/studio";

// Pagos (docs/plan-pagos.md, phase 5a). Connecting the account is the
// owner's alone; seeing the payments needs payments.view. The account id is
// read and written with the admin client after these checks (members have no
// update grant on it).

const OFF = "Los cobros no están activados para tu estudio.";

/** The member, while the module is on and the studio open. */
const paymentsContext = async () => {
  const context = await getStudioContext();

  if (
    !context ||
    context.studio.paused ||
    !context.studio.billing.open ||
    !context.studio.modules.includes("payments")
  ) {
    return null;
  }

  return context;
};

const isOwner = (context: StudioContext) => context.member.role === "owner";

const accountOf = async (studioId: number) => {
  const { data } = await createAdminClient()
    .from("studios")
    .select("stripe_account_id")
    .eq("id", studioId)
    .single();
  return data?.stripe_account_id ?? null;
};

const revalidate = () => {
  revalidatePath("/ajustes", "layout");
  revalidatePath("/pagos");
};

/** «Activar cobros»: creates the studio's Stripe account (once). */
export const activatePayments = async (): Promise<
  { ok: true } | { error: string }
> => {
  const context = await paymentsContext();

  if (!context) {
    return { error: OFF };
  }

  if (!isOwner(context)) {
    return { error: "Solo la dueña del estudio puede activar los cobros." };
  }

  if (await accountOf(context.studio.id)) {
    return { ok: true };
  }

  const admin = createAdminClient();
  const { data: form } = await admin
    .from("booking_forms")
    .select("slug")
    .eq("studio_id", context.studio.id)
    .maybeSingle();

  try {
    const result = await createStudioAccount(
      admin,
      {
        id: context.studio.id,
        name: context.studio.name,
        email: context.member.email,
        slug: form?.slug ?? null,
        whatsapp: context.studio.whatsapp,
      },
      env.NEXT_PUBLIC_APP_URL ?? "https://app.uphotox.com"
    );

    if (result.error) {
      return { error: result.error };
    }
  } catch (error) {
    log.error("connect: account creation failed", {
      studio: context.studio.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Stripe no respondió. Inténtalo de nuevo en un momento." };
  }

  revalidate();
  return { ok: true };
};

/**
 * The secret the embedded components ask for (they call it again when it
 * expires). The owner gets every component; other members only the
 * payments list, with refunds and disputes when they have payments.manage.
 */
export const paymentsClientSecret = async (): Promise<
  { secret: string } | { error: string }
> => {
  const context = await paymentsContext();

  if (!context) {
    return { error: OFF };
  }

  const owner = isOwner(context);

  if (!(owner || context.can("payments.view"))) {
    return { error: "No tienes acceso a los cobros." };
  }

  const accountId = await accountOf(context.studio.id);

  if (!accountId) {
    return { error: "El estudio todavía no ha activado los cobros." };
  }

  try {
    const secret = await accountSessionSecret(accountId, {
      owner,
      manage: owner || context.can("payments.manage"),
    });
    return secret ? { secret } : { error: OFF };
  } catch (error) {
    log.error("connect: account session failed", {
      studio: context.studio.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Stripe no respondió. Recarga la página." };
  }
};

/** Reads the account again (after the onboarding closes). */
export const refreshPaymentsStatus = async (): Promise<{
  status: PaymentsStatus | null;
}> => {
  const context = await paymentsContext();

  if (!(context && (isOwner(context) || context.can("payments.view")))) {
    return { status: null };
  }

  const accountId = await accountOf(context.studio.id);

  if (!accountId) {
    return { status: "none" };
  }

  const { status } = await syncPaymentsStatus(
    createAdminClient(),
    context.studio.id,
    accountId
  );
  revalidate();
  return { status };
};
