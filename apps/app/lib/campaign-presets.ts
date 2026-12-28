import type { Trigger } from "./campaigns";

/**
 * Starting points for new automations and broadcasts (Marketing). The studio
 * edits every word; {fields} are filled for each client (lib/campaigns.ts).
 */
export interface CampaignPreset {
  readonly body: string;
  /** «booking» = the studio's booking form, when it has one. */
  readonly button: {
    readonly label: string;
    readonly link: "booking" | "none";
  };
  readonly description: string;
  readonly heading: string;
  readonly id: string;
  readonly kind: "broadcast" | "automation";
  /** Only for studios with this module. */
  readonly module?: "payments";
  readonly name: string;
  /** Automations: false = it only creates the task. */
  readonly sendEmail: boolean;
  readonly subject: string;
  /** Automations: title of the task it also creates, or null. */
  readonly task: string | null;
  /** Automations: stage triggers need the studio to pick the stage. */
  readonly trigger: Trigger | null;
}

export const CAMPAIGN_PRESETS: readonly CampaignPreset[] = [
  {
    id: "meses-y-cumple",
    kind: "automation",
    name: "Meses y cumpleaños",
    description:
      "Una semana antes de los 3, 6, 9 meses y de cada cumpleaños del niño/a.",
    trigger: { type: "milestone", daysBefore: 7, which: "all" },
    subject: "¡{hijo} cumple {edad}!",
    heading: "¡{hijo} cumple {edad}!",
    body: "Hola {nombre},\n\n¡Qué rápido pasa el tiempo! {hijo} está a punto de cumplir {edad} y es el momento perfecto para guardar este recuerdo.\n\nReserva su sesión y nosotros nos encargamos del resto.",
    button: { label: "Reservar sesión", link: "booking" },
    sendEmail: true,
    task: null,
  },
  {
    id: "aviso-whatsapp",
    kind: "automation",
    name: "Aviso al equipo: escribir por WhatsApp",
    description:
      "Sin correo: una tarea para quien elijas una semana antes de los meses y cumpleaños, para escribir a la familia.",
    trigger: { type: "milestone", daysBefore: 7, which: "all" },
    subject: "",
    heading: "",
    body: "",
    button: { label: "", link: "none" },
    sendEmail: false,
    task: "Escribir a {nombre} por WhatsApp: {hijo} cumple {edad}",
  },
  {
    id: "bebe-en-camino",
    kind: "automation",
    name: "Bebé en camino: sesión newborn",
    description:
      "45 días antes de la fecha prevista de parto, para reservar la sesión newborn a tiempo.",
    trigger: { type: "due", days: -45 },
    subject: "Ya casi llega {hijo}: reserva su sesión newborn",
    heading: "Ya casi llega {hijo}",
    body: "Hola {nombre},\n\nFaltan pocas semanas para conocer a {hijo}. Las mejores fotos newborn se hacen en sus primeros 15 días, así que conviene reservar la fecha antes del parto.\n\nTe guardamos el hueco y lo ajustamos al día en que nazca.",
    button: { label: "Reservar sesión newborn", link: "booking" },
    sendEmail: true,
    task: "Llamar a {nombre}: reservar la sesión newborn de {hijo}",
  },
  {
    id: "recordatorio-sesion",
    kind: "automation",
    name: "Recordatorio de la sesión",
    description:
      "Dos días antes de la sesión, un correo al cliente con el día y la hora.",
    trigger: { type: "session", daysBefore: 2 },
    subject: "Te esperamos el {fecha}",
    heading: "¡Ya casi es tu sesión!",
    body: "Hola {nombre},\n\nTe recordamos tu sesión {sesion}: el {fecha} a las {hora}.\n\nSi necesitas cambiar algo, escríbenos por WhatsApp. ¡Nos vemos pronto!",
    button: { label: "", link: "none" },
    sendEmail: true,
    task: null,
  },
  {
    id: "coordinar-vestuario",
    kind: "automation",
    name: "Aviso al equipo: coordinar la sesión",
    description:
      "Sin correo: una tarea cinco días antes de cada sesión para escribir al cliente (vestuario, ideas, accesorios).",
    trigger: { type: "session", daysBefore: 5 },
    subject: "",
    heading: "",
    body: "",
    button: { label: "", link: "none" },
    sendEmail: false,
    task: "Escribir a {nombre}: vestuario e ideas para {sesion} ({fecha})",
  },
  {
    id: "prereserva-sin-pagar",
    kind: "automation",
    module: "payments",
    name: "Prereserva sin pagar",
    description:
      "Al día siguiente de que venza el plazo del depósito: un correo para retomarla y una tarea para escribirle.",
    trigger: { type: "unpaid", daysAfter: 1 },
    subject: "¿Te ayudamos a terminar tu reserva?",
    heading: "Todavía estás a tiempo",
    body: "Hola {nombre},\n\nVimos que empezaste a reservar {sesion} y se quedó a medias. La fecha que elegiste volvió a quedar libre, pero todavía puedes reservar esa u otra.\n\nSi tienes alguna duda, escríbenos por WhatsApp y te ayudamos.",
    button: { label: "Reservar mi sesión", link: "booking" },
    sendEmail: true,
    task: "Escribir a {nombre}: no terminó su reserva de {sesion}",
  },
  {
    id: "resena",
    kind: "automation",
    name: "Pedir reseña tras la entrega",
    description:
      "Unos días después de que la sesión entre en la etapa de entrega. Pon el enlace de tus reseñas de Google.",
    trigger: null,
    subject: "¿Qué te parecieron tus fotos, {nombre}?",
    heading: "¿Nos ayudas con una reseña?",
    body: "Hola {nombre},\n\nEsperamos que estés disfrutando de las fotos de {sesion}. Si te gustó la experiencia, una reseña nos ayuda muchísimo a que otras familias nos encuentren.\n\n¡Gracias de corazón!",
    button: { label: "Dejar una reseña", link: "none" },
    sendEmail: true,
    task: null,
  },
  {
    id: "temporada",
    kind: "broadcast",
    name: "Sesiones de temporada",
    description:
      "Un envío a quien elijas: mini sesiones de Navidad, Día de las Madres…",
    trigger: null,
    subject: "Mini sesiones de Navidad: pocas fechas",
    heading: "Mini sesiones de Navidad",
    body: "Hola {nombre},\n\nYa abrimos las fechas de las mini sesiones de Navidad. Son pocas y vuelan cada año.\n\nReserva la tuya y te enviamos todos los detalles.",
    button: { label: "Reservar mi fecha", link: "booking" },
    sendEmail: true,
    task: null,
  },
  {
    id: "en-blanco",
    kind: "broadcast",
    name: "Envío en blanco",
    description: "Un correo a quien elijas, escrito desde cero.",
    trigger: null,
    subject: "",
    heading: "",
    body: "Hola {nombre},\n\n",
    button: { label: "", link: "none" },
    sendEmail: true,
    task: null,
  },
];

export const presetById = (id: string | undefined) =>
  CAMPAIGN_PRESETS.find((preset) => preset.id === id) ?? null;
