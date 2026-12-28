import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { firmSessionAt } from "@/lib/booking-deposit";
import {
  ageLabel,
  clientStatus,
  dueDate,
  estimatedValue,
  nextMilestone,
  tagCatalog,
} from "@/lib/crm";
import { loadTasks, loadTeam, loadTimeline } from "@/lib/crm-data";
import { dayKey } from "@/lib/dates";
import { toLine } from "@/lib/payment-requests";
import { keptCents, type PaymentStatus } from "@/lib/payments";
import { requirePermission } from "@/lib/studio";
import { Header } from "../../components/header";
import { ClientRecord } from "./components/client-record";

export const metadata: Metadata = {
  title: "Cliente · Uphotox",
  description:
    "Ficha del cliente: fechas importantes, tareas, sesiones e historial.",
};

interface ClientPageProperties {
  readonly params: Promise<{ clientId: string }>;
}

const ClientPage = async ({ params }: ClientPageProperties) => {
  const context = await requirePermission("clients.view");
  const clientId = Number((await params).clientId);

  if (!Number.isInteger(clientId) || clientId <= 0) {
    notFound();
  }

  const supabase = await createClient();
  const crm = context.studio.modules.includes("crm");
  const marketing = context.studio.modules.includes("campaigns");
  // The client and what only needs its id, at once.
  const canViewPayments =
    context.can("payments.view") || context.can("payments.manage");
  const [{ data: client }, tasks, team, tagRows, paymentRows] =
    await Promise.all([
      supabase
        .from("clients")
        .select(
          "id, full_name, email, phone, notes, created_at, unsubscribed_at, tags:client_tags(name), people:client_people(id, name, relation, birth_date), cards(id, title, session_at, hold_until, board_id, created_at, boards(name), board_stages!cards_stage_id_board_id_fkey(name), package:packages!cards_package_fkey(name, price), card_extras(extra:extras!card_extras_extra_fkey(price)))"
        )
        .eq("id", clientId)
        .maybeSingle(),
      marketing
        ? loadTasks(supabase, { clientId, doneSince: "1970-01-01T00:00:00Z" })
        : Promise.resolve([]),
      loadTeam(supabase),
      crm
        ? supabase.from("client_tags").select("name").limit(5000)
        : Promise.resolve({ data: [] }),
      canViewPayments
        ? supabase
            .from("payments")
            .select(
              "id, kind, description, amount_cents, refunded_cents, status, method, method_label, paid_at, created_at, card:cards!payments_card_id_studio_id_fkey(title)"
            )
            .eq("client_id", clientId)
            .neq("status", "canceled")
            .order("created_at", { ascending: false })
            .limit(200)
        : Promise.resolve({ data: null }),
    ]);

  // RLS hides other studios' clients (and, for «only assigned» members,
  // clients without a card of theirs).
  if (!client) {
    notFound();
  }

  const now = new Date();
  const timeZone = context.studio.timeZone;
  const today = dayKey(now, timeZone);
  const cards = [...client.cards].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );

  const timeline = crm
    ? await loadTimeline(
        supabase,
        {
          id: client.id,
          createdAt: client.created_at,
          cards: cards.map((card) => ({
            id: card.id,
            title: card.title,
            boardId: card.board_id,
          })),
        },
        tasks,
        team
      )
    : [];

  return (
    <>
      <Header
        page={client.full_name}
        tour="cliente"
        trail={[
          { label: "Panel", href: "/" },
          { label: "Clientes", href: "/clientes" },
        ]}
      />
      <ClientRecord
        access={{
          canManage: context.can("clients.manage"),
          canDeleteCards: context.can("cards.delete"),
          crm,
          marketing,
          userId: context.userId,
        }}
        client={{
          id: client.id,
          fullName: client.full_name,
          email: client.email,
          phone: client.phone,
          notes: client.notes,
          createdAt: client.created_at,
          unsubscribedAt: client.unsubscribed_at,
          status: clientStatus(cards.map(firmSessionAt), now.getTime()),
          value: estimatedValue(
            cards.map((card) => ({
              packagePrice: card.package?.price ?? null,
              extraPrices: card.card_extras.flatMap((row) =>
                row.extra ? [row.extra.price] : []
              ),
            }))
          ),
          tags: client.tags
            .map((tag) => tag.name)
            .sort((a, b) => a.localeCompare(b, "es")),
          people: [...client.people]
            .sort((a, b) =>
              (a.birth_date ?? "9999").localeCompare(b.birth_date ?? "9999")
            )
            .map((person) => ({
              id: person.id,
              name: person.name,
              relation: person.relation,
              birthDate: person.birth_date,
              age: person.birth_date
                ? ageLabel(person.birth_date, today)
                : null,
              next: (() => {
                if (!person.birth_date) {
                  return null;
                }

                return person.relation === "expected"
                  ? dueDate(person.birth_date, today)
                  : nextMilestone(person.birth_date, today);
              })(),
            })),
          payments: paymentRows.data
            ? {
                paidCents: paymentRows.data.reduce(
                  (sum, row) => sum + keptCents(toLine(row)),
                  0
                ),
                pendingCents: paymentRows.data
                  .filter((row) => row.status === "pending")
                  .reduce((sum, row) => sum + row.amount_cents, 0),
                list: paymentRows.data.map((row) => ({
                  id: row.id,
                  cardTitle: row.card?.title ?? null,
                  description: row.description,
                  amountCents: row.amount_cents,
                  status: row.status as PaymentStatus,
                  how:
                    row.method === "offline"
                      ? (row.method_label ?? "Fuera de Uphotox")
                      : "Enlace de pago",
                  at: row.paid_at ?? row.created_at,
                })),
              }
            : null,
          sessions: cards.map((card) => ({
            id: card.id,
            title: card.title,
            sessionAt: card.session_at,
            boardId: card.board_id,
            boardName: card.boards?.name ?? "",
            stageName: card.board_stages?.name ?? "",
            packageName: card.package?.name ?? null,
          })),
        }}
        now={now.toISOString()}
        tagSuggestions={tagCatalog(
          (tagRows.data ?? []).map((row) => row.name)
        ).map((tag) => tag.name)}
        tasks={tasks.map((task) => ({
          id: task.id,
          title: task.title,
          notes: task.notes,
          dueAt: task.dueAt,
          doneAt: task.doneAt,
          assignedTo: task.assignedTo,
          client: task.client,
          card: task.card,
        }))}
        team={team}
        timeline={timeline}
      />
    </>
  );
};

export default ClientPage;
