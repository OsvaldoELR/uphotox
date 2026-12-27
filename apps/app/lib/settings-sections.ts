import type { Module } from "./permissions";

/**
 * Ajustes is split into sections, each with its own page under /ajustes.
 * Listed in the sidebar (submenu under «Ajustes») and on /ajustes itself.
 */
export interface SettingsSection {
  readonly description: string;
  readonly href: string;
  /** Shown only while the studio has this module. */
  readonly module?: Module;
  readonly title: string;
}

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    href: "/ajustes/estudio",
    title: "Estudio",
    description: "Nombre, WhatsApp y zona horaria.",
  },
  {
    href: "/ajustes/marca",
    title: "Marca",
    description: "Logo y color que ven tus clientes.",
  },
  {
    href: "/ajustes/ofertas",
    title: "Ofertas",
    description: "Tipos de sesión, paquetes y extras.",
    module: "catalog",
  },
  {
    href: "/ajustes/formulario",
    title: "Formulario de reserva",
    description: "Tu enlace para que los clientes reserven.",
    module: "booking",
  },
  {
    href: "/ajustes/agenda",
    title: "Agenda",
    description: "Horario del estudio, duración de cada sesión y margen.",
    module: "calendar",
  },
  {
    href: "/ajustes/canales",
    title: "Canales",
    description:
      "Por dónde hablas con tus clientes: correo, WhatsApp, Instagram…",
    module: "campaigns",
  },
  {
    href: "/ajustes/entrada",
    title: "Entrada de clientes",
    description: "Reservas que llegan de Typeform, Google Forms… por webhook.",
  },
  {
    href: "/ajustes/galerias",
    title: "Galerías",
    description: "Precio de las extras, galería completa y libros.",
    module: "galleries",
  },
  {
    href: "/ajustes/entregas",
    title: "Entregas",
    description: "Tiempo para descargar y espacio usado.",
    module: "deliveries",
  },
  {
    href: "/ajustes/pagos",
    title: "Pagos",
    description:
      "Cobros con tarjeta: tu cuenta de Stripe, sin salir de Uphotox.",
    module: "payments",
  },
  {
    href: "/ajustes/editor",
    title: "Editor",
    description: "Cómo edita la IA las fotos que elige cada cliente.",
    module: "editor",
  },
];

/** The sections a studio sees, given its modules. */
export const settingsSections = (modules: readonly string[]) =>
  SETTINGS_SECTIONS.filter(
    (section) => !section.module || modules.includes(section.module)
  );
