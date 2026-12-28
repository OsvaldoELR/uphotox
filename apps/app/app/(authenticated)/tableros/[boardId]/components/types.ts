import type { CardHold } from "@/lib/booking-deposit";
import type { BadgeTone } from "@/lib/payments";
import type { Role } from "@/lib/permissions";

export interface BoardStage {
  readonly client_message: string | null;
  readonly id: number;
  readonly name: string;
  readonly notify_client: boolean;
  readonly position: number;
}

export interface BoardClient {
  readonly email: string | null;
  readonly full_name: string;
  readonly id: number;
  readonly phone: string | null;
}

export interface BoardCard {
  readonly assigned_to: string | null;
  readonly client: BoardClient | null;
  /** Storage path of the cover thumbnail (null when there is none). */
  readonly cover_path: string | null;
  /** Short-lived signed URL for cover_path, created by the page. */
  readonly cover_url: string | null;
  /** Extras from the catalog sold with the session. */
  readonly extra_ids: readonly number[];
  readonly gallery_url: string | null;
  /** A booking waiting for its deposit (or not paid in time). */
  readonly hold: CardHold | null;
  readonly id: number;
  readonly notes: string | null;
  readonly package_id: number | null;
  /** «Pagado», «Falta $245»… (module Pagos, with payments.view). */
  readonly payment_badge: {
    readonly text: string;
    readonly tone: BadgeTone;
  } | null;
  readonly position: number;
  readonly session_at: string | null;
  /** Proposed by the client in the booking form; not confirmed yet. */
  readonly session_pending: boolean;
  readonly session_type_id: number | null;
  readonly stage_entered_at: string;
  readonly stage_id: number;
  readonly title: string;
}

export interface BoardMember {
  readonly id: string;
  readonly name: string;
  readonly role: Role;
}

/** What the current member may do here (RLS enforces the same rules). */
export interface BoardAccess {
  readonly canCreate: boolean;
  readonly canDelete: boolean;
  readonly canEdit: boolean;
  readonly canManage: boolean;
  /** May change the catalog (Ajustes → Catálogo). */
  readonly canManageCatalog: boolean;
  readonly canManageDeliveries: boolean;
  readonly canManageGalleries: boolean;
  readonly canMove: boolean;
  readonly canViewDeliveries: boolean;
  readonly canViewGalleries: boolean;
  /** Pagos: the card's payments block and the board's marks. */
  readonly canViewPayments: boolean;
  /** The photo storage (R2) is configured, so galleries can be created. */
  readonly galleriesReady: boolean;
  readonly onlyAssigned: boolean;
}
