import { createAdminClient } from "@repo/database/admin";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import type { Metadata } from "next";
import { dayKey } from "@/lib/dates";
import { callHow, callSlots, callWhen } from "@/lib/setup-call";
import { loadCallBusy, loadCallSettings } from "@/lib/setup-call-data";
import { requireStudio } from "@/lib/studio";
import { Header } from "../components/header";
import { CallBooking } from "./components/call-booking";

export const metadata: Metadata = {
  title: "Llamada con Osvaldo · Uphotox",
  description: "Agenda 15 minutos para dejar tu estudio configurado.",
};

/** Days shown (the first ones with free times). */
const DAYS_SHOWN = 5;

/**
 * The set-up call (lib/setup-call.ts): free times from the platform's hours
 * and Osvaldo's calendar, shown in the studio's zone. Data with the service
 * role, scoped to this studio's own call.
 */
const CallPage = async () => {
  const context = await requireStudio();
  const admin = createAdminClient();
  const now = Date.now();
  const timeZone = context.studio.timeZone;
  const [settings, { data: call }] = await Promise.all([
    loadCallSettings(admin),
    admin
      .from("platform_calls")
      .select("id, starts_at, phone")
      .eq("studio_id", context.studio.id)
      .eq("status", "booked")
      .gte("ends_at", new Date(now).toISOString())
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
  ]);
  const canBook = context.can("settings.manage");
  const groups = new Map<string, { start: number; label: string }[]>();

  if (settings.enabled && canBook && !call) {
    const busy = await loadCallBusy(admin, settings, now);

    for (const start of callSlots(settings, busy, now).flatMap(
      (group) => group.starts
    )) {
      const day = dayKey(start, timeZone);

      if (!groups.has(day) && groups.size >= DAYS_SHOWN) {
        break;
      }

      groups.set(day, [
        ...(groups.get(day) ?? []),
        {
          start,
          label: new Intl.DateTimeFormat("es", {
            timeZone,
            hour: "numeric",
            minute: "2-digit",
          }).format(start),
        },
      ]);
    }
  }

  const days = [...groups].map(([day, times]) => ({
    day,
    label: new Intl.DateTimeFormat("es", {
      timeZone,
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(times[0]?.start ?? now),
    times,
  }));

  return (
    <>
      <Header
        page="Llamada con Osvaldo"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex max-w-2xl flex-col gap-3">
          <HudLabel align="start">{`Llamada · ${settings.minutes} min`}</HudLabel>
          <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em]">
            Lo dejamos listo juntos
          </h1>
          <p className="text-muted-foreground text-sm">
            Sé lo confuso que puede ser empezar con un programa nuevo. En{" "}
            {settings.minutes} minutos me cuentas cómo trabajas y te dejo
            configurado lo que necesites: tus ofertas, tu formulario de reserva
            y tu tablero. Sin ventas. — Osvaldo, de Uphotox
          </p>
        </div>
        <CallBooking
          booked={
            call
              ? {
                  id: call.id,
                  when: callWhen(call.starts_at, timeZone),
                  how: callHow(settings.meetingUrl, call.phone),
                }
              : null
          }
          canBook={canBook}
          days={days}
          enabled={settings.enabled}
          minutes={settings.minutes}
          whatsapp={context.studio.whatsapp}
          zoneNote={`Horas de tu estudio (${timeZone.replaceAll("_", " ")})`}
        />
      </div>
    </>
  );
};

export default CallPage;
