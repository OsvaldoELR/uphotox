// The user manual («Ayuda»): one Markdown file per topic in
// content/manual/<slug>.md, written for the studio's owner. It is the public
// help center (/ayuda) and, whole, the help assistant's knowledge
// (lib/assistant.ts). Every new or changed feature updates its topic.

import type { Module } from "./permissions";

export interface ManualEntry {
  readonly description: string;
  /** Off = the assistant still knows it (to say it is off), the page shows it. */
  readonly module?: Module;
  readonly slug: string;
  readonly title: string;
}

export const MANUAL: readonly ManualEntry[] = [
  {
    slug: "primeros-pasos",
    title: "Primeros pasos",
    description:
      "Crear la cuenta y el estudio, el Panel, el menú y la prueba gratis.",
  },
  {
    slug: "tableros",
    title: "Tableros y tarjetas",
    description:
      "Las etapas de cada sesión, mover clientes y los avisos por correo.",
  },
  {
    slug: "clientes",
    title: "Clientes",
    description:
      "La lista, la ficha de cada cliente, importar un archivo y la entrada automática.",
  },
  {
    slug: "agenda",
    title: "Agenda",
    description:
      "Sesiones por día y semana, bloqueos, huecos libres y Google Calendar.",
    module: "calendar",
  },
  {
    slug: "ofertas",
    title: "Ofertas",
    description: "Tipos de sesión, paquetes y extras, también creados con IA.",
    module: "catalog",
  },
  {
    slug: "formulario-de-reserva",
    title: "Formulario de reserva",
    description:
      "Tu enlace para que los clientes reserven solos, con fecha y hora.",
    module: "booking",
  },
  {
    slug: "galerias",
    title: "Galerías",
    description:
      "El cliente elige sus fotos, su libro y su canvas; tú lo pasas a Lightroom.",
    module: "galleries",
  },
  {
    slug: "entregas",
    title: "Entregas",
    description:
      "Las fotos finales en alta: subirlas, enviarlas y ver si el cliente las descargó.",
    module: "deliveries",
  },
  {
    slug: "editor",
    title: "Editor con IA",
    description:
      "Limpieza de fondos y edición de las fotos que elige el cliente.",
    module: "editor",
  },
  {
    slug: "cobros",
    title: "Cobros con tarjeta",
    description:
      "Activar los cobros, qué tener a mano, el saldo y cuándo llega el dinero.",
    module: "payments",
  },
  {
    slug: "marketing",
    title: "Marketing",
    description: "Automatizaciones, envíos de correo y tareas del equipo.",
    module: "campaigns",
  },
  {
    slug: "equipo",
    title: "Equipo",
    description: "Usuarios, roles y permisos de quien trabaja contigo.",
  },
  {
    slug: "ajustes",
    title: "Ajustes",
    description: "Datos del estudio, WhatsApp, zona horaria, logo y color.",
  },
  {
    slug: "correos",
    title: "Correos",
    description: "Qué correos reciben tus clientes y tu equipo, y cuándo.",
  },
  {
    slug: "plan",
    title: "Tu plan de Uphotox",
    description: "La prueba gratis, el precio, pagar, cambiar o cancelar.",
  },
];

export const manualEntry = (slug: string) =>
  MANUAL.find((entry) => entry.slug === slug) ?? null;
