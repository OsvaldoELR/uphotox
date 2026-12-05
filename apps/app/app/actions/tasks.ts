"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { zonedTimeToIso } from "@/lib/dates";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

// Follow-ups («Seguimientos», docs/plan-crm.md). Every member sees and
// manages the tasks assigned to them or created by them; tasks.manage sees
// the whole team's. RLS enforces it.

const firstIssue = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Revisa los datos.";

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    schema.nullable()
  );

const TIME = /^\d{2}:\d{2}$/;

const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Escribe qué hay que hacer.")
    .max(200, "Máximo 200 caracteres."),
  notes: optional(z.string().trim().max(2000, "Máximo 2000 caracteres.")),
  /** «YYYY-MM-DD» in the studio's zone, or empty for no date. */
  dueDate: optional(z.iso.date("La fecha no es válida.")),
  /** «HH:MM», optional: without it the task is for the whole day. */
  dueTime: optional(z.string().regex(TIME, "La hora no es válida.")),
  assignedTo: optional(z.uuid()),
  clientId: optional(z.number().int().positive()),
  cardId: optional(z.number().int().positive()),
});

export type TaskInput = z.input<typeof taskSchema>;

// Everything with a task on it: the sidebar badge lives in the layout.
const revalidateTasks = () => {
  revalidatePath("/", "layout");
};

interface TaskRow {
  readonly assigned_to: string | null;
  readonly card_id: number | null;
  readonly client_id: number | null;
  readonly due_at: string | null;
  readonly notes: string | null;
  readonly title: string;
}

const values = (
  data: z.output<typeof taskSchema>,
  timeZone: string
): { error: string } | { row: TaskRow } => {
  let dueAt: string | null = null;

  if (data.dueDate) {
    // 00:00 = the whole day (same rule as a card's session date).
    dueAt = zonedTimeToIso(
      `${data.dueDate}T${data.dueTime ?? "00:00"}`,
      timeZone
    );

    if (!dueAt) {
      return { error: "La fecha no es válida." };
    }
  } else if (data.dueTime) {
    return { error: "Pon también el día." };
  }

  return {
    row: {
      title: data.title,
      notes: data.notes,
      due_at: dueAt,
      assigned_to: data.assignedTo,
      client_id: data.clientId,
      card_id: data.cardId,
    },
  };
};

export const createTask = async (input: TaskInput): Promise<ActionResult> => {
  const context = await requireStudio();
  const parsed = taskSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const data = {
    ...parsed.data,
    // Without tasks.manage a member can still hand a task to a teammate;
    // left empty, it is theirs.
    assignedTo: parsed.data.assignedTo ?? context.userId,
  };
  const built = values(data, context.studio.timeZone);

  if ("error" in built) {
    return built;
  }

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    ...built.row,
    studio_id: context.studio.id,
  });

  if (error) {
    return { error: "No se pudo crear el seguimiento." };
  }

  revalidateTasks();
  return { ok: true };
};

export const updateTask = async (
  taskId: number,
  input: TaskInput
): Promise<ActionResult> => {
  const context = await requireStudio();
  const parsed = taskSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const built = values(parsed.data, context.studio.timeZone);

  if ("error" in built) {
    return built;
  }

  // No RETURNING: handing the task to a teammate can take it out of what
  // the member sees, which would turn a good update into an RLS error.
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("tasks")
    .update(built.row, { count: "exact" })
    .eq("id", taskId);

  if (error || !count) {
    return { error: "No se pudo guardar el seguimiento." };
  }

  revalidateTasks();
  return { ok: true };
};

/** Marks a task done (now) or open again. */
export const setTaskDone = async (
  taskId: number,
  done: boolean
): Promise<ActionResult> => {
  await requireStudio();

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("tasks")
    .update(
      { done_at: done ? new Date().toISOString() : null },
      { count: "exact" }
    )
    .eq("id", taskId);

  if (error || !count) {
    return { error: "No se pudo cambiar el seguimiento." };
  }

  revalidateTasks();
  return { ok: true };
};

export const deleteTask = async (taskId: number): Promise<ActionResult> => {
  await requireStudio();

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("tasks")
    .delete({ count: "exact" })
    .eq("id", taskId);

  if (error || !count) {
    return { error: "No se pudo borrar el seguimiento." };
  }

  revalidateTasks();
  return { ok: true };
};
