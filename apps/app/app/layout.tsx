import "./styles.css";
import { AnalyticsProvider } from "@repo/analytics/provider";
import { DesignSystemProvider } from "@repo/design-system";
import { fonts } from "@repo/design-system/lib/fonts";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { NavigationProgress } from "@/components/navigation-progress";
import { nonceFromPolicy } from "@/lib/csp";
import { rootMetadata } from "@/lib/metadata";

// Title, description and share image every page inherits (lib/metadata.ts).
export const metadata: Metadata = rootMetadata;

interface RootLayoutProperties {
  readonly children: ReactNode;
}

// Every page renders per request: its scripts carry the nonce of that
// response's Content-Security-Policy (proxy.ts, lib/csp.ts). A page built
// ahead of time would have none, and the browser would block its scripts.
const RootLayout = async ({ children }: RootLayoutProperties) => {
  await connection();
  // next-themes writes an inline script (theme before paint): it needs the
  // nonce too, or the CSP blocks it.
  const nonce = nonceFromPolicy(
    (await headers()).get("content-security-policy")
  );

  return (
    <html className={fonts} lang="es" suppressHydrationWarning>
      <body>
        <AnalyticsProvider>
          <DesignSystemProvider nonce={nonce}>
            {/* Bar at the top while a screen loads (every page). */}
            <NavigationProgress />
            {children}
          </DesignSystemProvider>
        </AnalyticsProvider>
      </body>
    </html>
  );
};

export default RootLayout;
