"use client";

import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/campanas", label: "Automatizaciones", manage: true },
  { href: "/campanas/envios", label: "Envíos", manage: true },
  { href: "/campanas/tareas", label: "Tareas", manage: false },
] as const;

/**
 * Marketing (module «campaigns»): automations and broadcasts need
 * campaigns.manage; every member has «Tareas».
 */
export const MarketingTabs = ({
  canManage,
}: {
  /** campaigns.manage: automations and broadcasts. */
  readonly canManage: boolean;
}) => {
  const pathname = usePathname();
  const tabs = TABS.filter((tab) => canManage || !tab.manage);

  if (tabs.length < 2) {
    return null;
  }

  return (
    <nav
      aria-label="Marketing"
      className="flex flex-wrap gap-1 border-b px-4 md:px-10"
      data-tour="marketing-tabs"
    >
      {tabs.map((tab) => {
        const active =
          tab.href === "/campanas"
            ? pathname === "/campanas"
            : pathname.startsWith(tab.href);
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors",
              active
                ? "border-signal-ink font-bold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
            href={tab.href}
            key={tab.href}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
};
