import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import type { Metadata } from "next";
import { env } from "@/env";
import { loadStudioBookingForm } from "@/lib/booking-data";
import { studioBrand } from "@/lib/brand-assets";
import { formatMoney } from "@/lib/gallery";
import { requireModule } from "@/lib/studio";
import { Header } from "../../components/header";
import {
  BookingFormEditor,
  type FormBoard,
  type FormSessionType,
} from "./booking-form-editor";

export const metadata: Metadata = {
  title: "Formulario de reserva · Uphotox",
  description: "El formulario con el que tus clientes reservan su sesión.",
};

const BookingFormPage = async () => {
  const context = await requireModule("booking", "settings.manage");
  const supabase = await createClient();
  const [
    form,
    { data: boardRows },
    { data: typeRows },
    { data: packageRows },
    { data: studio },
  ] = await Promise.all([
    loadStudioBookingForm(supabase),
    supabase
      .from("boards")
      .select("id, name, board_stages(id, name, position)")
      .order("created_at"),
    // Deactivated types too: their questions stay editable for next season.
    supabase
      .from("session_types")
      .select("id, name, archived_at, deposit_mode")
      .order("position")
      .order("id"),
    supabase
      .from("packages")
      .select("id, session_type_id, name, price, archived_at")
      .order("price")
      .order("id"),
    supabase
      .from("studios")
      .select(
        "brand_color, brand_logo_path, stripe_account_id, payments_status, deposit_mode"
      )
      .eq("id", context.studio.id)
      .maybeSingle(),
  ]);

  const boards: FormBoard[] = (boardRows ?? []).map((board) => ({
    id: board.id,
    name: board.name,
    stages: [...board.board_stages]
      .sort((a, b) => a.position - b.position)
      .map(({ id, name }) => ({ id, name })),
  }));

  const types: FormSessionType[] = (typeRows ?? []).map((type) => ({
    id: type.id,
    name: type.name,
    active: type.archived_at === null,
    packages: (packageRows ?? [])
      .filter((row) => row.session_type_id === type.id)
      .map((row) => ({
        id: row.id,
        label: `${row.name} · ${formatMoney(row.price)}`,
        active: row.archived_at === null,
      })),
  }));

  return (
    <>
      <Header
        page="Formulario de reserva"
        tour="formulario"
        trail={[
          { label: "Panel", href: "/" },
          { label: "Ajustes", href: "/ajustes" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-8 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Formulario de reserva</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Tu enlace para reservar. El cliente elige la sesión, el paquete y
            los extras de tus ofertas, responde las preguntas de esa sesión y
            deja sus datos; la reserva entra como cliente y tarjeta, con el
            paquete ya puesto, y te llega un correo.
          </p>
        </div>
        <BookingFormEditor
          appUrl={env.NEXT_PUBLIC_APP_URL}
          boards={boards}
          brand={{ ...studioBrand(studio), studioName: context.studio.name }}
          calendar={context.studio.modules.includes("calendar")}
          deposit={
            context.studio.modules.includes("payments")
              ? {
                  // Without an amount anywhere there is nothing to ask for.
                  amount:
                    studio?.deposit_mode !== "off" ||
                    (typeRows ?? []).some((type) =>
                      ["fixed", "percent"].includes(type.deposit_mode)
                    ),
                  charging: studio?.payments_status === "active",
                }
              : null
          }
          form={form}
          types={types}
        />
      </div>
    </>
  );
};

export default BookingFormPage;
