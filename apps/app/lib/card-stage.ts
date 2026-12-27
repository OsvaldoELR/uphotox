import "server-only";

import type { createClient } from "@repo/database/server";
import { POSITION_STEP } from "./board-templates";
import type { StudioContext } from "./studio";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Moves the card to its board's stage with this gallery role, first in the
 * stage. Skipped when the board has none, the card is already there or the
 * member cannot move cards. No stage email: the gallery or the delivery sends its own.
 */
export const moveCardToGalleryStage = async (
  supabase: ServerClient,
  context: StudioContext,
  cardId: number,
  role: "sent" | "submitted" | "delivered"
) => {
  if (!context.can("cards.move")) {
    return null;
  }

  const { data: card } = await supabase
    .from("cards")
    .select("id, stage_id, board_id")
    .eq("id", cardId)
    .maybeSingle();

  if (!card) {
    return null;
  }

  const { data: stage } = await supabase
    .from("board_stages")
    .select("id")
    .eq("board_id", card.board_id)
    .eq("gallery_role", role)
    .maybeSingle();

  if (!stage || stage.id === card.stage_id) {
    return null;
  }

  const { data: first } = await supabase
    .from("cards")
    .select("position")
    .eq("stage_id", stage.id)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("cards")
    .update({
      stage_id: stage.id,
      position: (first?.position ?? POSITION_STEP) - POSITION_STEP,
    })
    .eq("id", card.id);

  return error ? null : { boardId: card.board_id };
};
