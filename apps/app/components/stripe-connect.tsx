"use client";

import {
  loadConnectAndInitialize,
  type StripeConnectInstance,
} from "@stripe/connect-js";
import { ConnectComponentsProvider } from "@stripe/react-connect-js";
import { type ReactNode, useEffect, useState } from "react";
import { paymentsClientSecret } from "@/app/actions/payments";
import { env } from "@/env";
import { CONNECT_LOCALE } from "@/lib/payments";

// Stripe's embedded Connect components (Pagos, docs/plan-pagos.md): they run
// in Stripe's iframes, so the SSN, the bank and the ID never pass through
// Uphotox. One instance per page; it asks the server for a fresh Account
// Session secret whenever the last one expires.

// «Mesa de luz»: ink text, cyan ink for actions, square-ish corners.
const APPEARANCE = {
  overlays: "dialog" as const,
  variables: {
    // Stripe's iframes can't use the app's Geist: the system sans instead
    // of the browser's default serif.
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    colorPrimary: "#006f8c",
    colorText: "#101b2b",
    colorDanger: "#c2410c",
    colorBorder: "#d5e3ea",
    borderRadius: "4px",
    fontSizeBase: "14px",
    spacingUnit: "10px",
  },
};

const fetchClientSecret = async () => {
  const result = await paymentsClientSecret();

  if ("error" in result) {
    throw new Error(result.error);
  }

  return result.secret;
};

export const StripeConnect = ({
  children,
}: {
  readonly children: ReactNode;
}) => {
  // Created after mounting: the server renders nothing here, so there is no
  // hydration mismatch, and Stripe's script only loads in the browser.
  const [instance, setInstance] = useState<StripeConnectInstance | null>(null);

  useEffect(() => {
    const publishableKey = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

    if (publishableKey) {
      setInstance(
        loadConnectAndInitialize({
          publishableKey,
          fetchClientSecret,
          appearance: APPEARANCE,
          locale: CONNECT_LOCALE,
        })
      );
    }
  }, []);

  if (!instance) {
    return (
      <div className="flex min-h-40 items-center justify-center text-muted-foreground text-sm">
        Cargando Stripe…
      </div>
    );
  }

  return (
    <ConnectComponentsProvider connectInstance={instance}>
      {children}
    </ConnectComponentsProvider>
  );
};
