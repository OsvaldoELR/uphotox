import { createClient } from "@repo/database/server";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { env } from "@/env";
import { requirePermission } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import {
  type WebhookBoard,
  WebhookSettings,
  type WebhookState,
} from "../webhook-settings";

export const metadata: Metadata = {
  title: "Entrada de clientes · Ajustes · Uphotox",
  description: "Reservas que llegan desde formularios de fuera.",
};

const InboundSettingsPage = async () => {
  await requirePermission("settings.manage");
  const supabase = await createClient();
  const [{ data: webhookRow }, { data: boardRows }] = await Promise.all([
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
    <SectionShell
      intro="Cada reserva que llega desde un formulario de fuera (Typeform, Google Forms…) se convierte en un cliente con su tarjeta, con todas las respuestas en las notas."
      title="Entrada de clientes"
      tour="ajustes-entrada"
    >
      <Panel className="max-w-3xl p-6">
        <WebhookSettings
          apiUrl={env.NEXT_PUBLIC_API_URL ?? null}
          boards={boards}
          webhook={webhook}
        />
      </Panel>
    </SectionShell>
  );
};

export default InboundSettingsPage;
