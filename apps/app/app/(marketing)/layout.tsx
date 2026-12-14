import type { ReactNode } from "react";
import { SiteFooter } from "./components/site-footer";
import { SiteHeader } from "./components/site-header";
import "./marketing.css";

/**
 * Uphotox's public website: the landing at uphotox.com (proxy.ts rewrites
 * «/» there to /inicio) and the legal pages. No session needed.
 */
const MarketingLayout = ({ children }: { readonly children: ReactNode }) => (
  <div className="flex min-h-dvh flex-col bg-background">
    <SiteHeader />
    <main className="flex-1">{children}</main>
    <SiteFooter />
  </div>
);

export default MarketingLayout;
