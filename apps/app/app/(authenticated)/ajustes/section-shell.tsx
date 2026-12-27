import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import type { ReactNode } from "react";
import type { TourId } from "@/lib/tours";
import { Header } from "../components/header";

/** Frame of every Ajustes section page: breadcrumb, title and intro. */
export const SectionShell = ({
  children,
  intro,
  title,
  tour,
}: {
  readonly children: ReactNode;
  readonly intro: string;
  readonly title: string;
  /** The section's first-visit guide, if it has one. */
  readonly tour?: TourId;
}) => (
  <>
    <Header
      page={title}
      tour={tour}
      trail={[
        { label: "Panel", href: "/" },
        { label: "Ajustes", href: "/ajustes" },
      ]}
    />
    <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
      <div className="flex flex-col gap-2">
        <HudLabel align="start">{title}</HudLabel>
        <p className="max-w-prose text-muted-foreground text-sm">{intro}</p>
      </div>
      {children}
    </div>
  </>
);
