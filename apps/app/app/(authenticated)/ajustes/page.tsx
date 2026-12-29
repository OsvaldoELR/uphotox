import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { ChevronRightIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { agendaStatus, toWeekHours } from "@/lib/calendar";
import { formatMoney } from "@/lib/gallery";
import { PAYMENTS_STATUS_TEXT, toPaymentsStatus } from "@/lib/payments";
import { settingsSections } from "@/lib/settings-sections";
import { requirePermission } from "@/lib/studio";
import { Header } from "../components/header";

export const metadata: Metadata = {
  title: "Ajustes · Uphotox",
  description: "Ajustes del estudio.",
};

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

const catalogStatus = (types: number, packages: number) =>
  types === 0
    ? "Todavía sin ofertas"
    : `${plural(types, "tipo de sesión", "tipos de sesión")} · ${plural(packages, "paquete", "paquetes")}`;

const formStatus = (form: { readonly enabled: boolean } | null) => {
  if (!form) {
    return "Todavía sin formulario";
  }

  return form.enabled ? "Encendido · recibe reservas" : "Apagado";
};

const brandStatus = (
  studio: {
    readonly brand_color: string | null;
    readonly brand_logo_path: string | null;
  } | null
) => {
  const parts = [
    studio?.brand_logo_path ? "Logo" : null,
    studio?.brand_color ? "Color propio" : null,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" · ") : "Sin logo ni color propio";
};

const inboundStatus = (webhook: { readonly enabled: boolean } | null) => {
  if (!webhook) {
    return "Sin activar";
  }

  return webhook.enabled ? "Recibiendo clientes" : "Apagada";
};

/**
 * Ajustes: one card per section (each has its own page, also listed in the
 * sidebar under «Ajustes»), with a one-line status.
 */
const SettingsPage = async () => {
  const context = await requirePermission("settings.manage");
  const supabase = await createClient();
  const [
    { count: typeCount },
    { count: packageCount },
    { data: bookingForm },
    { data: webhook },
    { data: studio },
  ] = await Promise.all([
    supabase
      .from("session_types")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase
      .from("packages")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase.from("booking_forms").select("enabled").maybeSingle(),
    supabase
      .from("studio_integrations")
      .select("enabled")
      .eq("provider", "webhook")
      .maybeSingle(),
    supabase
      .from("studios")
      .select(
        "extra_photo_price, brand_color, brand_logo_path, email_campaigns_enabled, calendar_hours, calendar_session_minutes, delivery_days, payments_status"
      )
      .eq("id", context.studio.id)
      .maybeSingle(),
  ]);

  const status: Record<string, string> = {
    "/ajustes/estudio": context.studio.whatsapp
      ? context.studio.name
      : `${context.studio.name} · falta el WhatsApp`,
    "/ajustes/marca": brandStatus(studio),
    "/ajustes/ofertas": catalogStatus(typeCount ?? 0, packageCount ?? 0),
    "/ajustes/formulario": formStatus(bookingForm),
    "/ajustes/entrada": inboundStatus(webhook),
    "/ajustes/canales": studio?.email_campaigns_enabled
      ? "Correo encendido"
      : "Correo apagado",
    "/ajustes/agenda": agendaStatus(
      toWeekHours(studio?.calendar_hours),
      studio?.calendar_session_minutes ?? 60
    ),
    "/ajustes/galerias": `Foto extra a ${formatMoney(Number(studio?.extra_photo_price ?? 20))}`,
    "/ajustes/entregas": `${studio?.delivery_days ?? 90} días para descargar`,
    "/ajustes/pagos":
      PAYMENTS_STATUS_TEXT[toPaymentsStatus(studio?.payments_status)].title,
  };

  return (
    <>
      <Header
        page="Ajustes"
        tour="ajustes"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Ajustes</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Elige qué quieres ajustar.
          </p>
        </div>
        <ul
          className="grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3"
          data-tour="settings-list"
        >
          {settingsSections(context.studio.modules).map((section) => (
            <li key={section.href}>
              <Link className="group block h-full" href={section.href}>
                <Panel className="flex h-full flex-col gap-2 p-5" interactive>
                  <span className="flex items-center justify-between gap-3 font-bold font-mono text-sm uppercase tracking-[0.12em]">
                    {section.title}
                    <ChevronRightIcon className="size-4 shrink-0 text-signal-ink transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {section.description}
                  </span>
                  {status[section.href] ? (
                    <span className="mt-auto pt-2 font-mono text-[11px] text-signal-ink uppercase tracking-[0.12em]">
                      {status[section.href]}
                    </span>
                  ) : null}
                </Panel>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
};

export default SettingsPage;
