"use server";

import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { env } from "@/env";
import { cleanPaymentMethods, type PaymentsStatus } from "@/lib/payments";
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

export interface PaymentRulesInput {
  readonly depositAmount: number | null;
  readonly depositMode: string;
  readonly methods: readonly string[];
  readonly offline: boolean;
  readonly types: readonly {
    readonly amount: number | null;
    readonly id: number;
    readonly mode: string;
  }[];
}

const TYPE_MODES = new Set(["studio", "off", "fixed", "percent"]);

/** A deposit amount that fits its mode, or an error to show. */
const depositProblem = (mode: string, amount: number | null) => {
  if (mode === "fixed" && !(amount && amount >= 1 && amount <= 99_999)) {
    return "Escribe la cantidad fija del depósito, en dólares.";
  }

  if (mode === "percent" && !(amount && amount >= 1 && amount <= 100)) {
    return "El porcentaje del depósito va de 1 a 100.";
  }

  return null;
};

/**
 * Ajustes → Pagos (settings.manage, through RLS): the deposit, per studio
 * and per session type, and the payments written down outside Uphotox.
 */
export const savePaymentRules = async (
  input: PaymentRulesInput
): Promise<{ ok: true } | { error: string }> => {
  const context = await paymentsContext();

  if (!context?.can("settings.manage")) {
    return { error: OFF };
  }

  const mode = ["off", "fixed", "percent"].includes(input.depositMode)
    ? input.depositMode
    : "off";
  const problem = depositProblem(mode, input.depositAmount);

  if (problem) {
    return { error: problem };
  }

  const methods = cleanPaymentMethods(input.methods);

  if (input.offline && methods.length === 0) {
    return { error: "Añade al menos una forma de pago, por ejemplo Zelle." };
  }

  for (const type of input.types) {
    if (!TYPE_MODES.has(type.mode)) {
      return { error: "Revisa el depósito de los tipos de sesión." };
    }

    const typeProblem = depositProblem(type.mode, type.amount);

    if (typeProblem) {
      return { error: typeProblem };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("studios")
    .update({
      deposit_mode: mode,
      deposit_amount: mode === "off" ? null : input.depositAmount,
      offline_payments: input.offline,
      ...(methods.length > 0 ? { payment_methods: methods } : {}),
    })
    .eq("id", context.studio.id);

  if (error) {
    log.error("payments: could not save the rules", { error: error.message });
    return { error: "No se pudieron guardar los ajustes de pagos." };
  }

  const results = await Promise.all(
    input.types.map((type) =>
      supabase
        .from("session_types")
        .update({
          deposit_mode: type.mode,
          deposit_amount: ["fixed", "percent"].includes(type.mode)
            ? type.amount
            : null,
        })
        .eq("id", type.id)
    )
  );

  if (results.some((result) => result.error)) {
    return { error: "No se pudo guardar el depósito de algún tipo de sesión." };
  }

  revalidate();
  return { ok: true };
};
