import { Panel } from "@repo/design-system/components/hud/panel";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@repo/design-system/components/ui/breadcrumb";
import { Separator } from "@repo/design-system/components/ui/separator";
import { SidebarTrigger } from "@repo/design-system/components/ui/sidebar";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { cn } from "@repo/design-system/lib/utils";
import { Fragment, type ReactNode } from "react";
import { PendingMark } from "@/components/navigation-progress";

/*
 * Screen skeletons for loading.tsx: the shape of the screen in grey while
 * its data loads, so a click changes the screen at once instead of leaving
 * the old one frozen. Each one mounts <PendingMark />, which keeps the bar at
 * the top running (components/navigation-progress.tsx).
 */

/** Stable keys for a fixed number of placeholders. */
export const slots = (count: number) =>
  Array.from({ length: count }, (_, index) => `slot-${index}`);

/** One grey placeholder block. */
export const Bone = ({ className }: { readonly className?: string }) => (
  <Skeleton
    className={cn(
      "rounded-sm bg-foreground/[0.07] motion-reduce:animate-none",
      className
    )}
  />
);

/** Same as the screens' Header; the page name is a bone when it is data. */
const SkeletonHeader = ({
  page,
  trail,
}: {
  readonly page?: string;
  readonly trail: readonly string[];
}) => (
  <header className="flex h-16 shrink-0 items-center gap-2 pr-4 md:pr-6">
    <div className="flex min-w-0 items-center gap-2 px-4 md:px-6">
      <SidebarTrigger className="-ml-1" />
      <Separator className="mr-2 h-4" orientation="vertical" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="font-mono text-[11px] uppercase tracking-[0.18em]">
          {trail.map((label) => (
            <Fragment key={label}>
              <BreadcrumbItem className="hidden md:block">
                {label}
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
            </Fragment>
          ))}
          <BreadcrumbItem className="min-w-0">
            {page ? (
              <BreadcrumbPage className="truncate font-semibold text-signal-ink">
                {page}
              </BreadcrumbPage>
            ) : (
              <Bone className="h-3 w-32" />
            )}
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  </header>
);

interface ScreenSkeletonProps {
  readonly children: ReactNode;
  /** Classes of the content area (the screens' usual padding by default). */
  readonly className?: string;
  /** Which screen it stands for (data-skeleton, read by the browser test). */
  readonly name: string;
  /** The page's name, or nothing when it comes from the data (a board). */
  readonly page?: string;
  /** Parent pages, as in the screen's Header. */
  readonly trail?: readonly string[];
}

/** Header + content area, marked busy for screen readers. */
export const ScreenSkeleton = ({
  children,
  className,
  name,
  page,
  trail = ["Panel"],
}: ScreenSkeletonProps) => (
  <>
    <PendingMark />
    <SkeletonHeader page={page} trail={page === "Panel" ? [] : trail} />
    <div
      aria-busy="true"
      className={cn(
        "flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10",
        className
      )}
      data-skeleton={name}
    >
      <output className="sr-only">Cargando…</output>
      {children}
    </div>
  </>
);

/** A section label (HudLabel): short text and a rule. */
export const LabelBone = ({ className }: { readonly className?: string }) => (
  <div className={cn("flex items-center gap-3", className)}>
    <Bone className="h-2.5 w-28" />
    <div className="h-px flex-1 bg-border" />
  </div>
);

/** A paragraph of `lines` lines, the last one shorter. */
export const TextBone = ({
  className,
  lines = 2,
}: {
  readonly className?: string;
  readonly lines?: number;
}) => (
  <div className={cn("flex max-w-prose flex-col gap-2", className)}>
    {slots(lines).map((key, index) => (
      <Bone
        className={cn("h-3", index === lines - 1 ? "w-2/3" : "w-full")}
        key={key}
      />
    ))}
  </div>
);

/** Chips or tabs in a row (filters, Marketing tabs). */
export const ChipsBone = ({
  count = 4,
  className,
}: {
  readonly count?: number;
  readonly className?: string;
}) => (
  <div className={cn("flex gap-2 overflow-hidden", className)}>
    {slots(count).map((key, index) => (
      <Bone
        className={cn("h-7 shrink-0", index % 2 ? "w-24" : "w-32")}
        key={key}
      />
    ))}
  </div>
);

/** A list like Clientes or Galerías: rows inside one bordered box. */
export const RowsBone = ({
  avatar = false,
  count = 6,
}: {
  readonly avatar?: boolean;
  readonly count?: number;
}) => (
  <ul className="divide-y border bg-card">
    {slots(count).map((key, index) => (
      <li className="flex items-center gap-4 px-4 py-3" key={key}>
        {avatar && <Bone className="size-9 shrink-0 rounded-full" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Bone className={cn("h-3.5", index % 3 === 1 ? "w-40" : "w-56")} />
          <Bone className="h-2.5 w-32" />
        </div>
        <div className="hidden flex-col items-end gap-2 sm:flex">
          <Bone className="h-3 w-24" />
          <Bone className="h-2.5 w-16" />
        </div>
      </li>
    ))}
  </ul>
);

/** A Panel with a title and a few lines (forms, settings, summaries). */
export const PanelBone = ({
  className,
  lines = 3,
}: {
  readonly className?: string;
  readonly lines?: number;
}) => (
  <Panel className={cn("flex flex-col gap-4 p-6", className)}>
    <Bone className="h-4 w-40" />
    {slots(lines).map((key) => (
      <div className="flex flex-col gap-2" key={key}>
        <Bone className="h-2.5 w-24" />
        <Bone className="h-9 w-full" />
      </div>
    ))}
  </Panel>
);

/** A board's funnel (BoardPipeline): name and one row of stage cells. */
export const PipelineBone = () => (
  <Panel className="flex flex-col gap-4 p-4">
    <div className="flex items-center gap-3">
      <Bone className="h-3 w-8" />
      <Bone className="h-4 w-48" />
    </div>
    <div className="grid auto-cols-[minmax(6.5rem,1fr)] grid-flow-col gap-px overflow-hidden bg-border">
      {slots(6).map((key) => (
        <div className="flex flex-col gap-2 bg-card p-3" key={key}>
          <Bone className="h-6 w-8" />
          <Bone className="h-2.5 w-20" />
        </div>
      ))}
    </div>
  </Panel>
);
