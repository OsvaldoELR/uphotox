import "server-only";
import type { createClient } from "@repo/database/server";
import { type QuestionDraft, slugify } from "./booking";

/**
 * Creating the studio's booking form (Ajustes → Formulario de reserva →
 * «Crear formulario», and «Crear con IA» when it adds questions before the
 * form exists). With the member's client: RLS scopes it to their studio and
 * checks settings.manage.
 */

type Supabase = Awaited<ReturnType<typeof createClient>>;

const TAKEN = "23505";
const TRAILING_HYPHENS = /-+$/;

/** The caller's studio form (RLS), or null. */
export const currentForm = async (supabase: Supabase) => {
  const { data } = await supabase
    .from("booking_forms")
    .select("id, studio_id")
    .maybeSingle();
  return data;
};

/** Where bookings land by default: the webhook's board/stage, else the first board. */
const defaultDestination = async (supabase: Supabase) => {
  const { data: webhook } = await supabase
    .from("studio_integrations")
    .select("board_id, stage_id")
    .eq("provider", "webhook")
    .not("board_id", "is", null)
    .maybeSingle();

  if (webhook?.board_id) {
    return { board_id: webhook.board_id, stage_id: webhook.stage_id };
  }

  const { data: board } = await supabase
    .from("boards")
    .select("id")
    .order("created_at")
    .limit(1)
    .maybeSingle();

  return { board_id: board?.id ?? null, stage_id: null };
};

/**
 * Addresses to try: the studio's name, then with -2, -3… after it. Other
 * studios' forms are invisible to RLS, so the database is asked by trying.
 */
const slugCandidates = (studioName: string) => {
  const base = slugify(studioName).slice(0, 36).replace(TRAILING_HYPHENS, "");
  return [base, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${base}-${n}`)];
};

/**
 * Inserts the studio's form, off, with no questions, at the first free
 * address. The caller checks that there is none yet.
 */
export const insertBookingForm = async (
  supabase: Supabase,
  studio: { readonly id: number; readonly name: string }
): Promise<{ id: number } | { error: string }> => {
  const destination = await defaultDestination(supabase);

  for (const slug of slugCandidates(studio.name)) {
    const { data, error } = await supabase
      .from("booking_forms")
      .insert({ studio_id: studio.id, slug, ...destination })
      .select("id")
      .single();

    if (data) {
      return data;
    }

    // Address taken by another studio: try the next one.
    if (!(error?.code === TAKEN && error.message.includes("slug"))) {
      return { error: "No se pudo guardar. Inténtalo de nuevo." };
    }
  }

  return { error: "No se encontró una dirección libre. Inténtalo de nuevo." };
};

/** Rows for booking_questions, numbered from `firstPosition`. */
export const questionRows = (
  drafts: readonly QuestionDraft[],
  ids: {
    readonly formId: number;
    readonly sessionTypeId: number | null;
    readonly studioId: number;
  },
  firstPosition: number
) =>
  drafts.map((draft, index) => ({
    studio_id: ids.studioId,
    form_id: ids.formId,
    session_type_id: ids.sessionTypeId,
    label: draft.label,
    help: draft.help,
    kind: draft.kind,
    options: draft.options ? [...draft.options] : null,
    required: draft.required,
    role: draft.role,
    position: firstPosition + index,
  }));
