import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { MessageCircleIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { env } from "@/env";
import { daysLeft } from "@/lib/billing";
import { ALL_MODULES } from "@/lib/permissions";
import { requirePlatformAdmin } from "@/lib/platform";
import { countOf, formatDay, timeAgo } from "@/lib/platform-format";
import { callWhen } from "@/lib/setup-call";
import { loadCallSettings } from "@/lib/setup-call-data";
import {
  FEEDBACK_SCORES,
  fillTip,
  nextTip,
  progressItems,
  TIP_CONDITIONS,
  tipLink,
  whatsappOpener,
} from "@/lib/tips";
import {
  loadNewStudios,
  loadTips,
  type NewStudio,
  type TipRow,
} from "@/lib/tips-data";
import { formatWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import { Header } from "../../(authenticated)/components/header";
import { CallSettingsForm } from "./components/call-settings-form";
import {
  CallStatusButtons,
  StudioTipControls,
  TipToggle,
} from "./components/controls";

export const metadata: Metadata = {
  title: "Acompañamiento · Superadmin · Uphotox",
  description: "Consejos, llamadas y opiniones de los estudios nuevos.",
};

const th =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono font-normal text-[10px] text-muted-foreground uppercase tracking-[0.2em]";
const td = "px-4 py-3 align-top text-xs";

const Stat = ({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) => (
  <div className="flex flex-col gap-1 bg-card px-4 py-3">
    <dt className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
      {label}
    </dt>
    <dd className="font-black font-mono text-xl tabular-nums">{value}</dd>
  </div>
);

const conditionLabel = (condition: string) =>
  (TIP_CONDITIONS as Record<string, { label: string }>)[condition]?.label ??
  condition;

/** A new studio: how far it got, its tips and how to reach it. */
const StudioRow = ({
  callZone,
  now,
  studio,
  tips,
}: {
  readonly callZone: string;
  readonly now: number;
  readonly studio: NewStudio;
  readonly tips: readonly TipRow[];
}) => {
  const last = studio.sends.at(-1);
  const lastTip = last ? tips.find((tip) => tip.id === last.tipId) : null;
  const next = nextTip(tips, {
    day: studio.day,
    now,
    progress: studio.progress,
    sent: new Set(studio.sends.map((send) => send.tipId)),
  });
  const left =
    studio.billing.billing_status === "trialing"
      ? daysLeft(studio.billing, now)
      : null;
  const values = {
    name: studio.ownerName,
    studioName: studio.name,
    daysLeft: left,
  };

  return (
    <tr data-studio-row={studio.id}>
      <td className={td}>
        <Link
          className="font-medium text-sm hover:text-signal-ink hover:underline"
          href={`/admin/estudios/${studio.id}`}
        >
          {studio.name}
        </Link>
        <p className="text-muted-foreground">
          {studio.ownerName || "Sin nombre"} ·{" "}
          {studio.ownerEmail ?? "sin correo"}
        </p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em]">
          Día {studio.day}
          {left === null ? " · paga" : ` · quedan ${countOf(left, "día")}`}
          {" · "}entró{" "}
          {timeAgo(new Date(studio.progress.lastSeenAt).toISOString())}
        </p>
        {!studio.gets && (
          <p className="mt-1 font-mono text-[10px] text-flare uppercase tracking-[0.14em]">
            {studio.tipsStoppedAt ? "Consejos parados" : "No recibe consejos"}
          </p>
        )}
      </td>
      <td className={td}>
        <div className="flex max-w-60 flex-wrap gap-1">
          {progressItems(studio.progress).map((item) => (
            <span
              className={cn(
                "border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]",
                item.done
                  ? "border-signal-ink/50 bg-signal/15 text-signal-ink"
                  : "text-muted-foreground"
              )}
              key={item.label}
            >
              {item.done ? "✓ " : ""}
              {item.label}
            </span>
          ))}
        </div>
        {studio.call && (
          <p className="mt-2 font-medium text-signal-ink">
            Llamada: {callWhen(studio.call.startsAt, callZone)}
          </p>
        )}
      </td>
      <td className={td}>
        {last && lastTip ? (
          <>
            <p className="max-w-56">{fillTip(lastTip.subject, values)}</p>
            <p className="text-muted-foreground">
              {timeAgo(last.sentAt)}
              {last.clickedAt ? " · abrió el botón" : ""}
            </p>
          </>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className={td}>
        {next ? (
          <p className="max-w-56">
            <span className="font-mono text-[10px] text-muted-foreground uppercase">
              {next.day <= studio.day ? "Toca ya" : `Día ${next.day}`} ·{" "}
            </span>
            {fillTip(next.subject, values)}
          </p>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className={td}>
        <div className="grid gap-2">
          {studio.whatsapp && (
            <Button asChild size="sm" variant="outline">
              <a
                href={whatsappUrl(
                  studio.whatsapp,
                  whatsappOpener(studio.progress, {
                    name: studio.ownerName,
                    studioName: studio.name,
                  })
                )}
                rel="noopener"
                target="_blank"
                title={formatWhatsapp(studio.whatsapp)}
              >
                <MessageCircleIcon className="size-3.5" /> WhatsApp
              </a>
            </Button>
          )}
          <StudioTipControls
            stopped={Boolean(studio.tipsStoppedAt)}
            studioId={studio.id}
          />
        </div>
      </td>
    </tr>
  );
};

/**
 * «Acompañamiento»: the first month of every new studio. Who is trying
 * Uphotox and how far they got, the tips they get by email (and the
 * editor of those tips), the set-up calls they book and what they think.
 * Dates in UTC like the rest of the panel, calls in the call settings' zone.
 */
const SupportPage = async () => {
  const { admin } = await requirePlatformAdmin();
  const now = Date.now();
  const [tips, studios, settings, sends, calls, feedback] = await Promise.all([
    loadTips(admin),
    loadNewStudios(admin, now),
    loadCallSettings(admin),
    admin.from("platform_tip_sends").select("tip_id, clicked_at, sent_at"),
    admin
      .from("platform_calls")
      .select(
        "id, starts_at, phone, note, status, studio:studios(id, name, owner:profiles!studios_owner_id_fkey(full_name, email))"
      )
      .eq("status", "booked")
      .gte("ends_at", new Date(now - 6 * 3_600_000).toISOString())
      .order("starts_at"),
    admin
      .from("platform_feedback")
      .select(
        "id, score, liked, missing, source, created_at, studio:studios(id, name), user:profiles(full_name, email)"
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const sendRows = sends.data ?? [];
  const byTip = new Map<number, { sent: number; clicks: number }>();

  for (const row of sendRows) {
    const entry = byTip.get(row.tip_id) ?? { sent: 0, clicks: 0 };
    byTip.set(row.tip_id, {
      sent: entry.sent + 1,
      clicks: entry.clicks + (row.clicked_at ? 1 : 0),
    });
  }

  const week = now - 7 * 86_400_000;
  const opinions = feedback.data ?? [];
  const average =
    opinions.length > 0
      ? (
          opinions.reduce((sum, row) => sum + row.score, 0) / opinions.length
        ).toFixed(1)
      : "—";

  return (
    <>
      <Header page="Acompañamiento" />
      <div className="flex flex-1 flex-col gap-12 px-4 pt-4 pb-12 md:px-10">
        <section className="flex flex-col gap-4">
          <HudLabel align="start">Superadmin</HudLabel>
          <div className="grid gap-1">
            <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em] md:text-4xl">
              Acompañamiento
            </h1>
            <p className="max-w-prose text-muted-foreground text-sm">
              El primer mes de cada estudio nuevo: un consejo al día por correo
              (firmado por ti, y si contestan te llega a ti), la llamada de 15
              minutos que agendan cuando se atascan y lo que opinan. Los
              estudios de cortesía no reciben nada.
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-px border bg-border sm:grid-cols-5">
            <Stat label="Estudios nuevos" value={String(studios.length)} />
            <Stat
              label="Consejos 7 días"
              value={String(
                sendRows.filter((row) => Date.parse(row.sent_at) >= week).length
              )}
            />
            <Stat
              label="Clics"
              value={String(sendRows.filter((row) => row.clicked_at).length)}
            />
            <Stat
              label="Llamadas próximas"
              value={String((calls.data ?? []).length)}
            />
            <Stat label="Opinión media" value={average} />
          </dl>
        </section>

        <section className="grid gap-3" data-section="studios">
          <HudLabel align="start">Estudios nuevos</HudLabel>
          {studios.length === 0 ? (
            <p className="border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
              No hay estudios en su primer mes.
            </p>
          ) : (
            <div className="overflow-x-auto border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b">
                  <tr>
                    <th className={th}>Estudio</th>
                    <th className={th}>Cómo va</th>
                    <th className={th}>Último consejo</th>
                    <th className={th}>Siguiente</th>
                    <th className={th}>Contacto</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {studios.map((studio) => (
                    <StudioRow
                      callZone={settings.timeZone}
                      key={studio.id}
                      now={now}
                      studio={studio}
                      tips={tips}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-muted-foreground text-xs">
            «WhatsApp» abre una conversación con un primer mensaje sobre lo que
            le falta (lo cambias antes de mandarlo). «El de hoy» le manda ya el
            consejo que le toca. El interruptor para o reanuda sus consejos.
          </p>
        </section>

        <section className="grid gap-3" data-section="tips">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <HudLabel align="start">{`Consejos · ${tips.length}`}</HudLabel>
            <Button asChild size="sm">
              <Link href="/admin/acompanamiento/nuevo">
                <PlusIcon className="size-4" /> Nuevo consejo
              </Link>
            </Button>
          </div>
          <div className="overflow-x-auto border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b">
                <tr>
                  <th className={th}>Día</th>
                  <th className={th}>Consejo</th>
                  <th className={th}>Cuándo</th>
                  <th className={th}>Enviados</th>
                  <th className={th}>Activo</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {tips.map((tip) => {
                  const counts = byTip.get(tip.id) ?? { sent: 0, clicks: 0 };
                  const link = tipLink(tip.button_path, ALL_MODULES);

                  return (
                    <tr
                      className="hover:bg-accent/60"
                      data-tip-row={tip.id}
                      key={tip.id}
                    >
                      <td className={cn(td, "font-black font-mono text-base")}>
                        {tip.day}
                      </td>
                      <td className={td}>
                        <Link
                          className="font-medium text-sm hover:text-signal-ink hover:underline"
                          href={`/admin/acompanamiento/${tip.id}`}
                        >
                          {tip.subject}
                        </Link>
                        {link && (
                          <p className="text-muted-foreground">
                            Botón: {tip.button_label} → {link.label}
                          </p>
                        )}
                      </td>
                      <td className={cn(td, "max-w-64 text-muted-foreground")}>
                        {conditionLabel(tip.condition)}
                      </td>
                      <td
                        className={cn(
                          td,
                          "whitespace-nowrap font-mono tabular-nums"
                        )}
                      >
                        {counts.sent} · {countOf(counts.clicks, "clic")}
                      </td>
                      <td className={td}>
                        <TipToggle enabled={tip.enabled} id={tip.id} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-muted-foreground text-xs">
            Cada estudio recibe como mucho uno al día y cada consejo una sola
            vez. Uno que no pudo salir su día sale hasta 2 días después; el de
            «2 días sin entrar» puede salir cualquier día del primer mes. Llegan
            de «Osvaldo de Uphotox» hacia las 9:00 (hora del Este), y el del día
            0 al crear el estudio.
          </p>
        </section>

        <section className="grid gap-4" data-section="calls">
          <HudLabel align="start">Llamadas de 15 minutos</HudLabel>
          {(calls.data ?? []).length === 0 ? (
            <p className="border border-dashed px-4 py-6 text-muted-foreground text-sm">
              No hay llamadas agendadas. Los estudios las agendan en{" "}
              <span className="font-mono">/llamada</span> desde el consejo «¿lo
              dejamos listo juntos?».
            </p>
          ) : (
            <div className="grid gap-2">
              {(calls.data ?? []).map((call) => (
                <Panel
                  className="flex flex-wrap items-start justify-between gap-4 p-4"
                  data-call-row={call.id}
                  key={call.id}
                >
                  <div className="grid gap-1 text-sm">
                    <p className="font-black font-mono first-letter:uppercase">
                      {callWhen(call.starts_at, settings.timeZone)}
                    </p>
                    <p>
                      {call.studio?.name} ·{" "}
                      {call.studio?.owner?.full_name ?? ""}{" "}
                      <span className="text-muted-foreground">
                        {call.studio?.owner?.email}
                      </span>
                    </p>
                    {call.note && (
                      <p className="text-muted-foreground">«{call.note}»</p>
                    )}
                    {call.phone && (
                      <a
                        className="text-signal-ink underline"
                        href={whatsappUrl(call.phone)}
                        rel="noopener"
                        target="_blank"
                      >
                        {formatWhatsapp(call.phone)}
                      </a>
                    )}
                  </div>
                  <CallStatusButtons callId={call.id} />
                </Panel>
              ))}
            </div>
          )}
          <details className="border bg-card p-4">
            <summary className="cursor-pointer font-medium text-sm">
              Tu horario para las llamadas
            </summary>
            <div className="mt-4">
              <CallSettingsForm
                calendarLinked={Boolean(env.PLATFORM_CALENDAR_ICS_URL)}
                initial={settings}
              />
            </div>
          </details>
        </section>

        <section className="grid gap-3" data-section="feedback">
          <HudLabel align="start">{`Opiniones · ${opinions.length}`}</HudLabel>
          {opinions.length === 0 ? (
            <p className="border border-dashed px-4 py-6 text-muted-foreground text-sm">
              Todavía nadie ha dejado su opinión. Se la pide el consejo del día
              4 y el correo de días de cortesía (pantalla{" "}
              <span className="font-mono">/opinion</span>).
            </p>
          ) : (
            <div className="grid gap-2">
              {opinions.map((row) => (
                <Panel className="grid gap-1 p-4 text-sm" key={row.id}>
                  <p>
                    <span className="font-black font-mono">{row.score}/5</span>{" "}
                    <span className="text-muted-foreground">
                      {
                        FEEDBACK_SCORES.find((item) => item.score === row.score)
                          ?.label
                      }{" "}
                      · {row.studio?.name} ·{" "}
                      {row.user?.full_name ?? row.user?.email} ·{" "}
                      {formatDay(row.created_at)}
                      {row.source ? ` · desde ${row.source}` : ""}
                    </span>
                  </p>
                  {row.liked && <p>Le gusta: {row.liked}</p>}
                  {row.missing && <p>Le falta: {row.missing}</p>}
                </Panel>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
};

export default SupportPage;
