import type { Enums } from "@repo/database";
import { type BillingRow, billingOpen, billingPublicOpen } from "./billing";

// Keep in sync with the studio_members.permissions check constraint.
export const PERMISSION_GROUPS = [
  {
    id: "boards",
    label: "Tableros",
    permissions: [
      { key: "boards.view", label: "Ver tableros y tarjetas" },
      { key: "boards.manage", label: "Crear y configurar tableros y etapas" },
    ],
  },
  {
    id: "cards",
    label: "Tarjetas",
    permissions: [
      { key: "cards.create", label: "Añadir clientes a un tablero" },
      { key: "cards.edit", label: "Editar los datos de una tarjeta" },
      { key: "cards.move", label: "Mover tarjetas entre etapas" },
      { key: "cards.delete", label: "Eliminar tarjetas" },
    ],
  },
  {
    id: "clients",
    label: "Clientes",
    permissions: [
      { key: "clients.view", label: "Ver la lista de clientes" },
      { key: "clients.manage", label: "Crear, editar y borrar clientes" },
    ],
  },
  {
    id: "calendar",
    label: "Agenda",
    permissions: [
      { key: "calendar.view", label: "Ver la agenda del estudio" },
      {
        key: "calendar.manage",
        label: "Bloquear días y crear eventos para todo el equipo",
      },
    ],
  },
  {
    id: "campaigns",
    label: "Marketing",
    permissions: [
      {
        key: "campaigns.manage",
        label: "Crear automatizaciones y enviar correos a los clientes",
      },
      {
        key: "tasks.manage",
        label: "Ver y repartir las tareas de todo el equipo",
      },
    ],
  },
  {
    id: "galleries",
    label: "Galerías",
    permissions: [
      {
        key: "galleries.view",
        label: "Ver galerías y copiar la selección para Lightroom",
      },
      {
        key: "galleries.manage",
        label: "Crear galerías, subir fotos y enviarlas al cliente",
      },
    ],
  },
  {
    id: "deliveries",
    label: "Entregas",
    permissions: [
      { key: "deliveries.view", label: "Ver las entregas de fotos finales" },
      {
        key: "deliveries.manage",
        label: "Crear entregas y subir las fotos finales",
      },
    ],
  },
  {
    id: "payments",
    label: "Pagos",
    permissions: [
      { key: "payments.view", label: "Ver los cobros a los clientes" },
      {
        key: "payments.manage",
        label: "Pedir pagos, devolverlos y responder disputas",
      },
    ],
  },
  {
    id: "editor",
    label: "Editor de imágenes",
    permissions: [{ key: "editor.access", label: "Usar el editor" }],
  },
  {
    id: "team",
    label: "Equipo",
    permissions: [
      { key: "team.manage", label: "Crear usuarios y asignar permisos" },
    ],
  },
  {
    id: "settings",
    label: "Ajustes del estudio",
    permissions: [
      { key: "settings.manage", label: "Cambiar los ajustes del estudio" },
    ],
  },
] as const;

export type Permission =
  (typeof PERMISSION_GROUPS)[number]["permissions"][number]["key"];

export const ALL_PERMISSIONS: Permission[] = PERMISSION_GROUPS.flatMap(
  (group) => group.permissions.map((permission) => permission.key)
);

export const isPermission = (value: string): value is Permission =>
  (ALL_PERMISSIONS as string[]).includes(value);

// Modules the platform can switch off per studio (studios.modules). A
// module's key is the prefix of its permissions (tasks.* belongs to
// campaigns, «Marketing»). Keep in sync with the studios.modules check
// constraint, private.has_permission and the private.require_module triggers
// on the module's tables. Boards, the client list, team and settings are
// always on.
export const MODULES = [
  {
    key: "galleries",
    label: "Galerías",
    short: "Galerías",
    description: "Selección de fotos por el cliente con su enlace privado.",
  },
  {
    key: "editor",
    label: "Editor de imágenes",
    short: "Editor",
    description: "Limpieza de fondos y edición con IA (gasta en modelos).",
  },
  {
    key: "crm",
    label: "CRM",
    short: "CRM",
    description:
      "Ficha completa del cliente: estado, etiquetas, fechas importantes e historial.",
  },
  {
    key: "campaigns",
    label: "Marketing",
    short: "Marketing",
    description:
      "Automatizaciones (correos y tareas), envíos de correo y tareas del equipo (gasta envíos de Resend). Necesita el CRM.",
    requires: "crm",
  },
  {
    key: "catalog",
    label: "Ofertas",
    short: "Ofertas",
    description:
      "Tipos de sesión, paquetes y extras; el paquete de cada tarjeta y «Crear con IA».",
  },
  {
    key: "booking",
    label: "Formulario de reserva",
    short: "Reservas",
    description:
      "Página pública para que los clientes reserven. Necesita Ofertas.",
    requires: "catalog",
  },
  {
    key: "calendar",
    label: "Agenda",
    short: "Agenda",
    description:
      "Sesiones en mes, semana y día, bloqueos, horario del estudio, huecos libres y enlace para Google Calendar.",
  },
  {
    key: "assistant",
    label: "Asistente de ayuda",
    short: "Ayuda",
    description:
      "Responde con IA cómo se usa Uphotox y lleva a cada pantalla (gasta en IA, con tope de preguntas al mes).",
  },
  {
    key: "deliveries",
    label: "Entregas",
    short: "Entregas",
    description:
      "Fotos finales en alta, con tope de espacio. En construcción: todavía no se pueden enviar al cliente.",
  },
  {
    key: "payments",
    label: "Pagos",
    short: "Pagos",
    description:
      "El estudio conecta su cuenta de Stripe y ve saldo, cobros y transferencias dentro de Uphotox. En construcción: todavía no cobra a sus clientes.",
  },
] as const satisfies readonly {
  readonly description: string;
  readonly key: string;
  readonly label: string;
  /** Another module this one needs (turned on with it, off without it). */
  readonly requires?: string;
  readonly short: string;
}[];

export type Module = (typeof MODULES)[number]["key"];

export const ALL_MODULES: Module[] = MODULES.map((module) => module.key);

export const isModule = (value: string): value is Module =>
  (ALL_MODULES as string[]).includes(value);

/** Stored modules made safe, in catalog order (so lists compare equal). */
export const toModules = (stored: readonly string[] | null | undefined) =>
  ALL_MODULES.filter((module) => stored?.includes(module));

/** Permissions whose prefix is not their module's key. */
const PERMISSION_MODULES: Partial<Record<string, Module>> = {
  tasks: "campaigns",
};

/** The module a permission belongs to, or null when it is always on. */
export const moduleOf = (permission: Permission): Module | null => {
  const prefix = permission.split(".")[0] ?? "";
  return PERMISSION_MODULES[prefix] ?? (isModule(prefix) ? prefix : null);
};

/** The module another one needs, if any. */
export const requiredModule = (module: Module): Module | null => {
  const entry = MODULES.find((item) => item.key === module);
  return entry && "requires" in entry ? (entry.requires as Module) : null;
};

/**
 * A module list made consistent: one whose required module is off is
 * dropped (the platform panel turns both on together).
 */
export const withRequirements = (modules: readonly Module[]) =>
  toModules(
    modules.filter((module) => {
      const needs = requiredModule(module);
      return !needs || modules.includes(needs);
    })
  );

/**
 * For service-role code, which skips RLS (client gallery, notifications,
 * daily jobs): whether the studio can use a module right now: on, not
 * paused and with its Uphotox subscription open. «public» (the client's
 * booking form and gallery) keeps working PUBLIC_GRACE_DAYS after closing.
 */
export const moduleAvailable = (
  studio:
    | (BillingRow & {
        readonly modules: readonly string[] | null;
        readonly suspended_at: string | null;
      })
    | null
    | undefined,
  module: Module,
  audience: "studio" | "public" = "studio"
) =>
  Boolean(
    studio &&
      !studio.suspended_at &&
      studio.modules?.includes(module) &&
      (audience === "public" ? billingPublicOpen(studio) : billingOpen(studio))
  );

/** Drops the permissions of modules the studio does not have. */
export const withModules = (
  permissions: readonly Permission[],
  modules: readonly Module[]
) =>
  permissions.filter((permission) => {
    const module = moduleOf(permission);
    return module === null || modules.includes(module);
  });

export type Role = Enums<"studio_role">;
export type MemberRole = Exclude<Role, "owner">;

// Role names stay in English (product decision); descriptions are UI copy.
export const ROLES: Record<Role, { label: string; description: string }> = {
  owner: {
    label: "Owner",
    description: "Dueña del estudio. Tiene todos los permisos.",
  },
  photographer: {
    label: "Photographer",
    description: "Agenda sesiones y mueve a los clientes por el flujo.",
  },
  editor: {
    label: "Editor",
    description: "Edita las fotos y avanza las etapas de edición.",
  },
  assistant: {
    label: "Assistant",
    description: "Gestiona clientes y el día a día del tablero.",
  },
};

export const MEMBER_ROLES: MemberRole[] = [
  "photographer",
  "editor",
  "assistant",
];

// Starting point when the owner picks a role; every toggle stays editable.
export const ROLE_DEFAULTS: Record<MemberRole, Permission[]> = {
  photographer: [
    "boards.view",
    "cards.create",
    "cards.edit",
    "cards.move",
    "clients.view",
    "calendar.view",
    "galleries.view",
    "galleries.manage",
    "deliveries.view",
    "deliveries.manage",
  ],
  editor: [
    "boards.view",
    "cards.move",
    "galleries.view",
    "galleries.manage",
    "deliveries.view",
    "deliveries.manage",
    "editor.access",
  ],
  assistant: [
    "boards.view",
    "cards.create",
    "cards.edit",
    "cards.move",
    "clients.view",
    "clients.manage",
    "calendar.view",
    "calendar.manage",
    "tasks.manage",
  ],
};
