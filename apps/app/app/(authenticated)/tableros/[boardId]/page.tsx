import { createClient } from "@repo/database/server";
import { isStorageConfigured } from "@repo/storage";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cardHold } from "@/lib/booking-deposit";
import { loadCatalog } from "@/lib/catalog-data";
import { isEmailEnabled } from "@/lib/email";
import { loadBoardPaymentBadges } from "@/lib/payment-requests";
import { requirePermission } from "@/lib/studio";
import { Header } from "../../components/header";
import { KanbanBoard } from "./components/kanban-board";
import type { BoardCard, BoardMember } from "./components/types";

export const metadata: Metadata = {
  title: "Tablero · Uphotox",
  description: "Flujo de trabajo del estudio.",
};

interface BoardPageProperties {
  readonly params: Promise<{ boardId: string }>;
  /** ?tarjeta=<id> opens that card (links from the Clients module). */
  readonly searchParams: Promise<{ tarjeta?: string }>;
}

const BoardPage = async ({ params, searchParams }: BoardPageProperties) => {
  const context = await requirePermission("boards.view");
  const boardId = Number((await params).boardId);
  const requestedCard = Number((await searchParams).tarjeta);

  if (!Number.isSafeInteger(boardId) || boardId <= 0) {
    notFound();
  }

  const supabase = await createClient();
  const canViewPayments =
    context.can("payments.view") || context.can("payments.manage");
  const [board, stages, cards, members, catalog, badges] = await Promise.all([
    supabase.from("boards").select("id, name").eq("id", boardId).maybeSingle(),
    supabase
      .from("board_stages")
      .select("id, name, position, notify_client, client_message")
      .eq("board_id", boardId)
      .order("position"),
    supabase
      .from("cards")
      .select(
        "id, title, stage_id, position, session_at, session_pending, hold_until, gallery_url, notes, assigned_to, stage_entered_at, cover_path, session_type_id, package_id, extras:card_extras(extra_id), client:clients(id, full_name, email, phone)"
      )
      .eq("board_id", boardId)
      .order("position"),
    supabase
      .from("studio_members")
      .select("user_id, role, profiles(full_name, email)"),
    // Ofertas (module «catalog»): without it cards have no «Paquete» block.
    context.studio.modules.includes("catalog")
      ? loadCatalog(supabase)
      : Promise.resolve(null),
    // Pagos: what each card was paid and asked (the marks on the board).
    canViewPayments ? loadBoardPaymentBadges(supabase, boardId) : null,
  ]);

  // RLS hides boards from other studios, so this is also the access check.
  if (!board.data) {
    notFound();
  }

  // Covers live in a private bucket: one batch of short-lived signed URLs.
  const coverPaths = (cards.data ?? [])
    .map((card) => card.cover_path)
    .filter((path): path is string => Boolean(path));
  const { data: signed } = coverPaths.length
    ? await supabase.storage
        .from("card-covers")
        .createSignedUrls(coverPaths, 60 * 60)
    : { data: [] };
  const coverUrls = new Map(
    (signed ?? []).map((entry) => [entry.path, entry.signedUrl])
  );
  const boardCards: BoardCard[] = (cards.data ?? []).map(
    ({ extras, hold_until, ...card }) => ({
      ...card,
      hold: cardHold(hold_until, context.studio.timeZone, Date.now()),
      payment_badge: badges?.get(card.id) ?? null,
      extra_ids: extras.map((row) => row.extra_id),
      cover_url: card.cover_path
        ? (coverUrls.get(card.cover_path) ?? null)
        : null,
    })
  );

  const boardMembers: BoardMember[] = (members.data ?? []).map((member) => ({
    id: member.user_id,
    role: member.role,
    name: member.profiles?.full_name ?? member.profiles?.email ?? "Sin nombre",
  }));

  return (
    <>
      <Header
        page={board.data.name}
        tour="tablero"
        trail={[
          { label: "Panel", href: "/" },
          { label: "Tableros", href: "/tableros" },
        ]}
      />
      <KanbanBoard
        access={{
          canCreate: context.can("cards.create"),
          canEdit: context.can("cards.edit"),
          canMove: context.can("cards.move"),
          canDelete: context.can("cards.delete"),
          canManage: context.can("boards.manage"),
          canManageCatalog: context.can("settings.manage"),
          canViewPayments,
          canViewGalleries:
            context.can("galleries.view") || context.can("galleries.manage"),
          canManageGalleries: context.can("galleries.manage"),
          canViewDeliveries:
            context.can("deliveries.view") || context.can("deliveries.manage"),
          canManageDeliveries: context.can("deliveries.manage"),
          galleriesReady: isStorageConfigured(),
          onlyAssigned: context.member.onlyAssigned,
        }}
        boardId={boardId}
        boardName={board.data.name}
        cards={boardCards}
        catalog={catalog}
        emailEnabled={isEmailEnabled()}
        initialCardId={
          boardCards.some((card) => card.id === requestedCard)
            ? requestedCard
            : null
        }
        members={boardMembers}
        stages={stages.data ?? []}
        studioName={context.studio.name}
      />
    </>
  );
};

export default BoardPage;
