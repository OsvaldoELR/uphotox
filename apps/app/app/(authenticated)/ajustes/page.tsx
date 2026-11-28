import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import type { Metadata } from "next";
import Link from "next/link";
import { env } from "@/env";
import { toChoice } from "@/lib/editor";
import { requirePermission } from "@/lib/studio";
import { formatWhatsapp } from "@/lib/whatsapp";
import { Header } from "../components/header";
import { EditorSettingsForm } from "./editor-settings";
import { BookFormatsEditor, GallerySettingsForm } from "./gallery-settings";
import { SettingsForm } from "./settings-form";
import {
  type WebhookBoard,
  WebhookSettings,
  type WebhookState,
} from "./webhook-settings";

export const metadata: Metadata = {
  title: "Ajustes · Uphotox",
  description: "Ajustes del estudio.",
};

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

const catalogSummary = (types: number, packages: number) =>
  types === 0
    ? "Todavía sin catálogo"
    : `${plural(types, "tipo de sesión", "tipos de sesión")} · ${plural(packages, "paquete", "paquetes")}`;

const bookingFormSummary = (form: { readonly enabled: boolean } | null) => {
  if (!form) {
    return "Todavía sin formulario";
  }

  return form.enabled ? "Encendido · recibe reservas" : "Apagado";
};

const BookingFormSection = ({
  form: bookingForm,
}: {
  readonly form: { readonly enabled: boolean; readonly slug: string } | null;
}) => (
  <section className="flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      <HudLabel align="start">Formulario de reserva</HudLabel>
      <p className="max-w-prose text-muted-foreground text-sm">
        Tu enlace para que los clientes reserven: eligen sesión, paquete y
        extras de tu catálogo, y la reserva entra como tarjeta.
      </p>
    </div>
    <Panel className="flex max-w-xl flex-wrap items-center justify-between gap-4 p-6">
      <div className="grid min-w-0 gap-1">
        <p className="font-mono text-sm">{bookingFormSummary(bookingForm)}</p>
        {bookingForm ? (
          <p className="truncate font-mono text-muted-foreground text-xs">
            {`${env.NEXT_PUBLIC_APP_URL.replace("https://", "")}/reservar/${bookingForm.slug}`}
          </p>
        ) : null}
      </div>
      <Button asChild size="sm">
        <Link href="/ajustes/formulario">
          {bookingForm ? "Abrir formulario" : "Crear formulario"}
        </Link>
      </Button>
    </Panel>
  </section>
);

const SettingsPage = async () => {
  const context = await requirePermission("settings.manage");
  const supabase = await createClient();
  const [
    { data: webhookRow },
    { data: boardRows },
    { data: editor },
    { data: formatRows },
    { count: typeCount },
    { count: packageCount },
    { data: bookingForm },
  ] = await Promise.all([
    supabase
      .from("studio_integrations")
      .select(
        "token, enabled, board_id, stage_id, last_received_at, last_error"
      )
      .eq("provider", "webhook")
      .maybeSingle(),
    supabase
      .from("boards")
      .select("id, name, board_stages(id, name, position)")
      .order("created_at"),
    supabase
      .from("studios")
      .select(
        "editor_helpers, editor_framing, editor_monthly_limit, editor_platform_limit, editor_keep_days, editor_mode, editor_level, editor_model, extra_photo_price, full_gallery_price, full_gallery_note"
      )
      .eq("id", context.studio.id)
      .maybeSingle(),
    supabase
      .from("book_formats")
      .select("id, size_short, size_long, back_cover")
      .order("size_short")
      .order("size_long"),
    supabase
      .from("session_types")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase
      .from("packages")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase.from("booking_forms").select("slug, enabled").maybeSingle(),
  ]);

  const boards: WebhookBoard[] = (boardRows ?? []).map((board) => ({
    id: board.id,
    name: board.name,
    stages: [...board.board_stages]
      .sort((a, b) => a.position - b.position)
      .map(({ id, name }) => ({ id, name })),
  }));

  const webhook: WebhookState | null = webhookRow
    ? {
        token: webhookRow.token,
        enabled: webhookRow.enabled,
        boardId: webhookRow.board_id,
        stageId: webhookRow.stage_id,
        lastReceivedAt: webhookRow.last_received_at,
        lastError: webhookRow.last_error,
      }
    : null;

  return (
    <>
      <Header page="Ajustes" trail={[{ label: "Panel", href: "/" }]} />
      <div className="flex flex-1 flex-col gap-10 px-4 pt-4 pb-12 md:px-10">
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <HudLabel align="start">Ajustes del estudio</HudLabel>
            <p className="max-w-prose text-muted-foreground text-sm">
              Cómo se presenta tu estudio en los avisos que reciben tus
              clientes.
            </p>
          </div>
          <Panel className="max-w-xl p-6">
            <SettingsForm
              name={context.studio.name}
              timeZone={context.studio.timeZone}
              whatsapp={
                context.studio.whatsapp
                  ? formatWhatsapp(context.studio.whatsapp)
                  : ""
              }
            />
          </Panel>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <HudLabel align="start">Catálogo</HudLabel>
            <p className="max-w-prose text-muted-foreground text-sm">
              Tus tipos de sesión, paquetes y extras. En cada tarjeta se elige
              el paquete, y la galería toma de ahí las fotos incluidas y el
              libro o canvas.
            </p>
          </div>
          <Panel className="flex max-w-xl flex-wrap items-center justify-between gap-4 p-6">
            <p className="font-mono text-sm">
              {catalogSummary(typeCount ?? 0, packageCount ?? 0)}
            </p>
            <Button asChild size="sm">
              <Link href="/ajustes/catalogo">
                {typeCount ? "Abrir catálogo" : "Crear catálogo"}
              </Link>
            </Button>
          </Panel>
        </section>

        <BookingFormSection form={bookingForm} />

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <HudLabel align="start">Entrada de clientes</HudLabel>
            <p className="max-w-prose text-muted-foreground text-sm">
              Cada reserva que llega desde un formulario de fuera (Typeform,
              Google Forms…) se convierte en un cliente con su tarjeta, con
              todas las respuestas en las notas.
            </p>
          </div>
          <Panel className="max-w-3xl p-6">
            <WebhookSettings
              apiUrl={env.NEXT_PUBLIC_API_URL ?? null}
              boards={boards}
              webhook={webhook}
            />
          </Panel>
        </section>

        {context.studio.modules.includes("galleries") && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <HudLabel align="start">Galerías</HudLabel>
              <p className="max-w-prose text-muted-foreground text-sm">
                Lo que ve el cliente al elegir sus fotos: el precio de las
                extras, la galería completa sin editar y qué libros llevan
                contraportada.
              </p>
            </div>
            <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
              <Panel className="p-6">
                <GallerySettingsForm
                  extraPhotoPrice={Number(editor?.extra_photo_price ?? 20)}
                  fullGalleryNote={editor?.full_gallery_note ?? null}
                  fullGalleryPrice={
                    editor?.full_gallery_price == null
                      ? null
                      : Number(editor.full_gallery_price)
                  }
                />
              </Panel>
              <Panel className="p-6">
                <h3 className="mb-3 font-bold font-mono text-sm uppercase tracking-[0.12em]">
                  Libros
                </h3>
                <BookFormatsEditor
                  formats={(formatRows ?? []).map((row) => ({
                    id: row.id,
                    short: row.size_short,
                    long: row.size_long,
                    backCover: row.back_cover,
                  }))}
                />
              </Panel>
            </div>
          </section>
        )}

        {context.studio.modules.includes("editor") && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <HudLabel align="start">Editor</HudLabel>
              <p className="max-w-prose text-muted-foreground text-sm">
                Cómo trabaja la edición con IA de las fotos que elige cada
                cliente: qué se edita, con cuánta exigencia y con qué modelo.
              </p>
            </div>
            <Panel className="max-w-3xl p-6">
              <EditorSettingsForm
                platformLimit={
                  editor?.editor_platform_limit == null
                    ? null
                    : Number(editor.editor_platform_limit)
                }
                settings={{
                  choice: toChoice({
                    mode: editor?.editor_mode,
                    level: editor?.editor_level,
                    model: editor?.editor_model,
                  }),
                  helpers: editor?.editor_helpers ?? true,
                  framing: editor?.editor_framing ?? false,
                  monthlyLimit:
                    editor?.editor_monthly_limit === null ||
                    editor?.editor_monthly_limit === undefined
                      ? null
                      : Number(editor.editor_monthly_limit),
                  keepDays: editor?.editor_keep_days ?? 30,
                }}
              />
            </Panel>
          </section>
        )}
      </div>
    </>
  );
};

export default SettingsPage;
