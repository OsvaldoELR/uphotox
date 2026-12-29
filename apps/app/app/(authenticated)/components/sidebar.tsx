"use client";

import { UserButton } from "@repo/auth/components/user-button";
import { StudioBackdrop } from "@repo/design-system/components/hud/backdrop";
import { CropMarks } from "@repo/design-system/components/hud/crop-marks";
import { ModeToggle } from "@repo/design-system/components/mode-toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@repo/design-system/components/ui/sidebar";
import {
  ApertureIcon,
  CalendarDaysIcon,
  CircleHelpIcon,
  CreditCardIcon,
  ImagesIcon,
  KanbanIcon,
  LayoutDashboardIcon,
  type LucideIcon,
  MegaphoneIcon,
  PackageOpenIcon,
  Settings2Icon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { AssistantSheet } from "@/components/assistant-sheet";
import { BrandLogo } from "@/components/brand-logo";
import { HelpBubble, OPENED_KEY } from "@/components/help-bubble";
import { LinkStatusIcon } from "@/components/navigation-progress";
import { SidebarStorage } from "@/components/storage-meter";
import type { Permission } from "@/lib/permissions";
import { settingsSections } from "@/lib/settings-sections";
import { Search } from "./search";

interface GlobalSidebarProperties {
  /** The help assistant («Ayuda»); null while its module is off. */
  readonly assistant: {
    readonly storageKey: string;
    readonly supportEmail: string;
  } | null;
  readonly children: ReactNode;
  /** The member's open follow-ups due today or earlier. */
  readonly dueTasks: number;
  /** Studio modules on (some Ajustes sections depend on them). */
  readonly modules: readonly string[];
  readonly permissions: Permission[];
  /** Space used by the deliveries; null for who does not manage them. */
  readonly storage: { readonly limit: number; readonly used: number } | null;
  readonly studioName: string;
  readonly user: {
    name: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
}

interface NavLink {
  readonly title: string;
  readonly url: string;
}

interface NavItem {
  /** Count shown at the right edge (hidden when 0). */
  readonly badge?: number;
  readonly icon: LucideIcon;
  /** Submenu, shown while the item is open (e.g. Ajustes → its sections). */
  readonly items?: readonly NavLink[];
  /** Hidden while the platform has this module off for the studio. */
  readonly module?: string;
  /** Hidden unless the member has this permission (or any of these). */
  readonly permission?: Permission | readonly Permission[];
  readonly title: string;
  /** Without a url the module is planned but not built yet. */
  readonly url?: string;
}

const studio: NavItem[] = [
  { title: "Panel", url: "/", icon: LayoutDashboardIcon },
  {
    title: "Tableros",
    url: "/tableros",
    icon: KanbanIcon,
    permission: "boards.view",
  },
  {
    title: "Agenda",
    url: "/agenda",
    icon: CalendarDaysIcon,
    module: "calendar",
    permission: "calendar.view",
  },
  {
    title: "Clientes",
    url: "/clientes",
    icon: UsersIcon,
    permission: "clients.view",
  },
  // Automations, broadcasts and tasks; without campaigns.manage it opens
  // straight on the member's tasks (see GlobalSidebar).
  {
    title: "Marketing",
    url: "/campanas",
    icon: MegaphoneIcon,
    module: "campaigns",
  },
  {
    title: "Galerías",
    url: "/galerias",
    icon: ImagesIcon,
    permission: ["galleries.view", "galleries.manage"],
  },
  {
    title: "Entregas",
    url: "/entregas",
    icon: PackageOpenIcon,
    permission: ["deliveries.view", "deliveries.manage"],
  },
  {
    title: "Pagos",
    url: "/pagos",
    icon: CreditCardIcon,
    module: "payments",
    permission: "payments.view",
  },
  {
    title: "Editor",
    url: "/editor",
    icon: ApertureIcon,
    permission: "editor.access",
  },
];

const admin: NavItem[] = [
  {
    title: "Equipo",
    url: "/equipo",
    icon: ShieldCheckIcon,
    permission: "team.manage",
  },
  {
    title: "Ajustes",
    url: "/ajustes",
    icon: Settings2Icon,
    permission: "settings.manage",
  },
];

const groupLabel =
  "font-mono text-[10px] text-signal-ink/80 uppercase tracking-[0.3em]";

// Active item: cyan rail on the left edge, like a lit HUD indicator.
const menuButton =
  "data-[active=true]:font-semibold data-[active=true]:shadow-[inset_2px_0_0_var(--signal-ink)]";

const isActive = (pathname: string, url: string) =>
  url === "/"
    ? pathname === "/"
    : pathname === url || pathname.startsWith(`${url}/`);

/**
 * On phones the menu is a sheet over the screen: close it as soon as a link
 * is tapped, so the next screen (or its skeleton) is seen loading.
 */
const useCloseOnPhone = () => {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };
};

const SubMenu = ({
  items,
  pathname,
}: {
  readonly items: readonly NavLink[];
  readonly pathname: string;
}) => {
  const closeOnPhone = useCloseOnPhone();
  return (
    <SidebarMenuSub>
      {items.map((sub) => (
        <SidebarMenuSubItem key={sub.url}>
          <SidebarMenuSubButton
            asChild
            className="data-[active=true]:font-semibold data-[active=true]:text-signal-ink"
            isActive={isActive(pathname, sub.url)}
          >
            <Link href={sub.url} onClick={closeOnPhone}>
              <span>{sub.title}</span>
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      ))}
    </SidebarMenuSub>
  );
};

const NavGroup = ({
  items,
  label,
  pathname,
}: {
  readonly items: NavItem[];
  readonly label: string;
  readonly pathname: string;
}) => {
  const closeOnPhone = useCloseOnPhone();
  return (
    <SidebarGroup>
      <SidebarGroupLabel className={groupLabel}>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              {item.url ? (
                <SidebarMenuButton
                  asChild
                  className={menuButton}
                  isActive={isActive(pathname, item.url)}
                  tooltip={item.title}
                >
                  <Link href={item.url} onClick={closeOnPhone}>
                    <LinkStatusIcon icon={item.icon} />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              ) : (
                <>
                  <SidebarMenuButton aria-disabled tooltip={item.title}>
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge className="font-mono text-[9px] text-muted-foreground uppercase tracking-[0.2em]">
                    Pronto
                  </SidebarMenuBadge>
                </>
              )}
              {item.url && item.badge ? (
                <SidebarMenuBadge className="tabular font-bold font-mono text-[10px] text-signal-ink">
                  {item.badge > 99 ? "99+" : item.badge}
                </SidebarMenuBadge>
              ) : null}
              {item.items && item.url && isActive(pathname, item.url) ? (
                <SubMenu items={item.items} pathname={pathname} />
              ) : null}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

/** «Espacio»: always in view above «Ayuda»; opens the deliveries. */
const StorageButton = ({
  storage,
}: {
  readonly storage: NonNullable<GlobalSidebarProperties["storage"]>;
}) => {
  const closeOnPhone = useCloseOnPhone();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        className="h-auto py-2"
        data-tour="storage"
        tooltip="Espacio de tus entregas"
      >
        <Link href="/entregas" onClick={closeOnPhone}>
          <SidebarStorage {...storage} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

/** «Ayuda»: the assistant's chat, or the help center when it is off. */
const HelpButton = ({
  assistant,
  onOpen,
}: Pick<GlobalSidebarProperties, "assistant"> & {
  readonly onOpen: () => void;
}) => {
  const { setOpenMobile } = useSidebar();

  if (!assistant) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton asChild data-tour="help" tooltip="Centro de ayuda">
          <a href="/ayuda" rel="noopener" target="_blank">
            <CircleHelpIcon />
            <span>Centro de ayuda</span>
          </a>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        data-assistant-open
        data-tour="help"
        onClick={() => {
          setOpenMobile(false);
          onOpen();
        }}
        tooltip="Ayuda"
      >
        <CircleHelpIcon />
        <span>Ayuda</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

/**
 * The assistant's chat, opened from «Ayuda» in the menu or from the
 * floating help bubble (which also reminds, now and then, that it is there).
 */
const Assistant = ({
  assistant,
  modules,
  onOpenChange,
  open,
}: Pick<GlobalSidebarProperties, "modules"> & {
  readonly assistant: NonNullable<GlobalSidebarProperties["assistant"]>;
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
}) => (
  <>
    <HelpBubble hidden={open} onOpen={() => onOpenChange(true)} />
    <AssistantSheet
      modules={modules}
      onOpenChange={onOpenChange}
      open={open}
      storageKey={assistant.storageKey}
      supportEmail={assistant.supportEmail}
    />
  </>
);

export const GlobalSidebar = ({
  assistant,
  children,
  dueTasks,
  modules,
  permissions,
  storage,
  studioName,
  user,
}: GlobalSidebarProperties) => {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const openHelp = (open: boolean) => {
    if (open) {
      // No reminder bubble for a while after using it.
      window.localStorage.setItem(OPENED_KEY, String(Date.now()));
    }

    setHelpOpen(open);
  };
  const allowed = ({ module, permission }: NavItem) => {
    if (module && !modules.includes(module)) {
      return false;
    }

    if (!permission) {
      return true;
    }

    const anyOf = typeof permission === "string" ? [permission] : permission;
    return anyOf.some((key) => permissions.includes(key));
  };
  const visible = (items: NavItem[]) => items.filter(allowed);
  const settings = settingsSections(modules).map(({ href, title }) => ({
    title,
    url: href,
  }));
  const adminItems = visible(admin).map((item) =>
    item.url === "/ajustes" ? { ...item, items: settings } : item
  );

  return (
    <>
      <Sidebar variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className="h-auto flex-col items-start gap-1.5 py-2"
                size="lg"
              >
                <Link href="/">
                  <BrandLogo />
                  <span className="w-full truncate font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
                    {studioName}
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        {permissions.includes("boards.view") && <Search />}
        <SidebarContent data-tour="sidebar-nav">
          <NavGroup
            items={visible(studio).map((item) =>
              item.url === "/campanas"
                ? {
                    ...item,
                    badge: dueTasks,
                    url: permissions.includes("campaigns.manage")
                      ? "/campanas"
                      : "/campanas/tareas",
                  }
                : item
            )}
            label="Estudio"
            pathname={pathname}
          />
          {adminItems.length > 0 && (
            <NavGroup
              items={adminItems}
              label="Administración"
              pathname={pathname}
            />
          )}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            {storage && <StorageButton storage={storage} />}
            <HelpButton assistant={assistant} onOpen={() => openHelp(true)} />
            <SidebarMenuItem className="flex items-center gap-2">
              <UserButton
                avatarUrl={user.avatarUrl}
                email={user.email}
                links={[
                  { href: "/plan", label: "Mi plan" },
                  { href: "/ayuda", label: "Centro de ayuda" },
                ]}
                name={user.name}
              />
              <ModeToggle />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="isolate overflow-hidden md:peer-data-[variant=inset]:shadow-[0_0_0_1px_var(--border)]">
        <StudioBackdrop variant="calm" />
        <CropMarks className="inset-3 hidden md:block" />
        {children}
      </SidebarInset>
      {assistant && (
        <Assistant
          assistant={assistant}
          modules={modules}
          onOpenChange={openHelp}
          open={helpOpen}
        />
      )}
    </>
  );
};
