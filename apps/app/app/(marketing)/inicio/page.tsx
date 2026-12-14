import { StudioBackdrop } from "@repo/design-system/components/hud/backdrop";
import { Button } from "@repo/design-system/components/ui/button";
import type { Metadata } from "next";
import { priceText } from "@/lib/billing";
import { publicPageMetadata } from "@/lib/metadata";
import { appLink, SITE } from "@/lib/site";
import { SessionJourney } from "../components/session-journey";

export const metadata: Metadata = {
  ...publicPageMetadata({
    title: "Uphotox · Gestiona tu estudio de fotografía",
    description: `Reservas con tu marca, un tablero para cada sesión, galerías para que el cliente elija sus fotos y correos que salen solos. ${SITE.trialDays} días gratis, sin tarjeta.`,
  }),
  alternates: { canonical: SITE.url },
};

/** What a studio juggles today, and where it goes in Uphotox. */
const BEFORE_AFTER = [
  {
    before: "Typeform o Google Forms, y copiar las respuestas a mano",
    after:
      "Tu formulario de reserva: el cliente elige sesión, paquete y extras, y la tarjeta se crea sola",
  },
  {
    before: "Una hoja de cálculo o la memoria para saber en qué va cada sesión",
    after:
      "Un tablero por tipo de sesión, con cada cliente en su etapa y cuántos días lleva ahí",
  },
  {
    before: "Escribir a cada cliente para contarle cómo va",
    after:
      "Un correo automático con tu marca y tu WhatsApp cada vez que la sesión avanza",
  },
  {
    before:
      "Pixieset para que elijan, y los números de foto a Lightroom uno a uno",
    after:
      "Galería para elegir favoritas, extras, portada del libro y canvas, y la lista de nombres para pegar en Lightroom",
  },
];

const FEATURES = [
  {
    title: "Reservas con tu marca",
    text: "Tus sesiones con foto y descripción, paquetes y extras con precio, y las preguntas que tú quieras. Lo compartes con un enlace, un código QR o dentro de tu web.",
  },
  {
    title: "Ofertas en minutos",
    text: "Pega tu lista de precios o una captura y Uphotox arma tus tipos de sesión, paquetes y extras. Tú solo revisas y guardas.",
  },
  {
    title: "Clientes que vuelven",
    text: "Cada cliente con sus sesiones, etiquetas y fechas importantes. Correos automáticos antes de los 3, 6 y 9 meses, de cada cumpleaños y de la fecha de parto.",
  },
  {
    title: "Tu equipo, cada uno en lo suyo",
    text: "Usuarios para fotógrafas, asistentes y editores, con permisos por persona. Quien solo debe ver sus sesiones, ve solo las suyas.",
  },
];

const STEPS = [
  {
    title: "Crea tu estudio",
    text: "Con tu correo, en un par de minutos. Pones tu logo, tu color y tu WhatsApp.",
  },
  {
    title: "Carga tus ofertas",
    text: "A mano o pegando tu lista de precios. Si ya tienes clientes, los importas de un archivo.",
  },
  {
    title: "Comparte tu enlace de reserva",
    text: "En tu Instagram, tu WhatsApp o tu web. Cada reserva entra a tu tablero.",
  },
];

const INCLUDED = [
  "Formulario de reserva con tu marca",
  "Tableros y correos automáticos al cliente",
  "Galerías para elegir fotos",
  "Clientes, fechas importantes y automatizaciones",
  "Ofertas creadas con IA",
  "Equipo sin límite de usuarios",
];

const QUESTIONS = [
  {
    q: "¿Necesito tarjeta para probarlo?",
    a: `No. Tienes ${SITE.trialDays} días gratis con todo incluido. Si te gusta, eliges tu plan y pagas con tarjeta desde la app.`,
  },
  {
    q: "¿Qué pasa cuando termina la prueba?",
    a: "Si no eliges un plan, la app se pausa hasta que lo hagas: no se borra nada. Tu formulario y tus galerías siguen funcionando unos días más para tus clientes.",
  },
  {
    q: "¿Mis clientes tienen que crear una cuenta?",
    a: "No. Reservan desde tu enlace y eligen sus fotos desde el suyo, sin registrarse. Ven tu nombre y tu logo, no el de Uphotox.",
  },
  {
    q: "Ya uso Typeform. ¿Puedo seguir con él?",
    a: "Sí. Uphotox recibe sus respuestas por Make o Zapier y crea la tarjeta sola. También puedes importar los clientes que ya tienes agendados desde un archivo.",
  },
  {
    q: "¿Puedo cancelar cuando quiera?",
    a: "Sí, desde «Mi plan», sin llamar a nadie. El plan sigue hasta el final del periodo que ya pagaste.",
  },
  {
    q: "¿En qué idioma está?",
    a: "Todo en español: la app, tu formulario, tus galerías y los correos que reciben tus clientes.",
  },
];

/**
 * The one-minute presentation (made outside the repo, D:/reels/uphotox/v/r1).
 * Its subtitles are burned in; the captions track is for screen readers and
 * players that want text, so it is not on by default.
 */
const VIDEO = {
  src: "/video/uphotox-presentacion.mp4",
  poster: "/video/uphotox-presentacion.jpg",
  captions: "/video/uphotox-presentacion.vtt",
} as const;

const sectionTitle =
  "font-black font-mono text-2xl uppercase tracking-[-0.01em] md:text-3xl";

const LandingPage = () => (
  <>
    <section className="relative isolate overflow-hidden border-b">
      <StudioBackdrop />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:px-8 lg:grid-cols-[1fr_1.05fr] lg:py-24">
        <div className="flex flex-col gap-6">
          <h1 className="font-black font-mono text-4xl uppercase leading-[1.05] tracking-[-0.02em] md:text-5xl">
            Tu estudio de fotos, de la reserva a la entrega
          </h1>
          <p className="max-w-[34rem] text-lg text-muted-foreground">
            Uphotox junta lo que hoy tienes repartido entre formularios, hojas
            de cálculo, WhatsApp y Pixieset: reservas con tu marca, un tablero
            para cada sesión, galerías para que tu cliente elija sus fotos y
            correos que salen solos.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <a href={appLink("/sign-up")}>
                Probar {SITE.trialDays} días gratis
              </a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#video">Ver el video</a>
            </Button>
          </div>
          <p className="text-muted-foreground text-sm">
            Sin tarjeta. Después, {priceText("month")} con todo incluido.
          </p>
        </div>
        <SessionJourney />
      </div>
    </section>

    <section
      className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 md:px-8"
      id="video"
    >
      <h2 className={sectionTitle}>Uphotox en un minuto</h2>
      <p className="mt-3 max-w-[40rem] text-muted-foreground">
        De la reserva a la entrega: así trabaja un estudio con Uphotox.
      </p>
      <div className="corner-notch relative mt-8 overflow-hidden border bg-card [--notch:14px]">
        <video
          className="block aspect-video w-full"
          controls
          playsInline
          poster={VIDEO.poster}
          preload="none"
        >
          <source src={VIDEO.src} type="video/mp4" />
          <track
            kind="captions"
            label="Español"
            src={VIDEO.captions}
            srcLang="es"
          />
        </video>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-4 py-16 md:px-8">
      <h2 className={sectionTitle}>Lo que deja de estar repartido</h2>
      <div className="mt-8 border">
        <div className="hidden grid-cols-2 border-b bg-secondary/60 text-muted-foreground text-sm md:grid">
          <span className="px-5 py-3">Hoy</span>
          <span className="border-l px-5 py-3">Con Uphotox</span>
        </div>
        <ul className="divide-y">
          {BEFORE_AFTER.map((row) => (
            <li className="grid md:grid-cols-2" key={row.before}>
              <p className="px-5 pt-4 text-muted-foreground line-through decoration-muted-foreground/40 md:py-4">
                {row.before}
              </p>
              <p className="px-5 pt-1 pb-4 font-medium md:border-l md:py-4">
                {row.after}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>

    <section className="border-y bg-secondary/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:px-8">
        {FEATURES.map((feature) => (
          <div className="flex flex-col gap-2" key={feature.title}>
            <h3 className="font-bold font-mono text-lg uppercase tracking-[0.02em]">
              {feature.title}
            </h3>
            <p className="max-w-[32rem] text-muted-foreground">
              {feature.text}
            </p>
          </div>
        ))}
      </div>
    </section>

    <section
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:px-8"
      id="como-funciona"
    >
      <h2 className={sectionTitle}>Empiezas hoy</h2>
      <ol className="mt-8 grid gap-8 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li
            className="flex flex-col gap-2 border-signal-ink border-t-2 pt-4"
            key={step.title}
          >
            <span className="tabular font-black font-mono text-signal-ink text-xl">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="font-bold text-lg">{step.title}</h3>
            <p className="text-muted-foreground">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>

    <section className="scroll-mt-20 border-y bg-secondary/40" id="precio">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:px-8">
        <div className="flex flex-col gap-3">
          <h2 className={sectionTitle}>Un solo plan, con todo</h2>
          <p className="max-w-[30rem] text-muted-foreground">
            Sin planes escondidos ni límites de usuarios. Pruébalo{" "}
            {SITE.trialDays} días gratis y decide.
          </p>
        </div>
        <div className="corner-notch relative border bg-card p-6 [--notch:14px] sm:p-8">
          <p className="flex items-baseline gap-2">
            <span className="tabular font-black font-mono text-5xl">$19</span>
            <span className="text-muted-foreground">al mes</span>
          </p>
          <p className="mt-1 text-muted-foreground text-sm">
            o {priceText("year")}: dos meses gratis.
          </p>
          <ul className="mt-6 grid gap-2">
            {INCLUDED.map((item) => (
              <li className="flex gap-2.5" key={item}>
                <span
                  aria-hidden="true"
                  className="mt-2 size-1.5 shrink-0 bg-signal-ink"
                />
                {item}
              </li>
            ))}
          </ul>
          <Button asChild className="mt-8 w-full" size="lg">
            <a href={appLink("/sign-up")}>
              Probar {SITE.trialDays} días gratis
            </a>
          </Button>
          <p className="mt-3 text-center text-muted-foreground text-xs">
            Sin tarjeta para probar. Cancelas cuando quieras.
          </p>
        </div>
      </div>
    </section>

    <section
      className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16 md:px-8"
      id="preguntas"
    >
      <h2 className={sectionTitle}>Preguntas</h2>
      <div className="mt-8 divide-y border-y">
        {QUESTIONS.map((item) => (
          <details className="group py-4" key={item.q}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {item.q}
              <span
                aria-hidden="true"
                className="font-mono text-signal-ink transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="mt-3 text-muted-foreground">{item.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-muted-foreground">
        ¿Otra duda? Escríbenos a{" "}
        <a className="text-signal-ink underline" href={`mailto:${SITE.email}`}>
          {SITE.email}
        </a>
        .
      </p>
    </section>
  </>
);

export default LandingPage;
