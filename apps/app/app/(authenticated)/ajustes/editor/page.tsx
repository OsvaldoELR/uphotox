import { createClient } from "@repo/database/server";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toChoice } from "@/lib/editor";
import { requirePermission } from "@/lib/studio";
import { EditorSettingsForm } from "../editor-settings";
import { SectionShell } from "../section-shell";

export const metadata: Metadata = {
  title: "Editor · Ajustes · Uphotox",
  description: "Cómo edita la IA las fotos que elige cada cliente.",
};

const optionalNumber = (value: number | null | undefined) =>
  value === null || value === undefined ? null : Number(value);

const EditorSettingsPage = async () => {
  const context = await requirePermission("settings.manage");

  if (!context.studio.modules.includes("editor")) {
    notFound();
  }

  const supabase = await createClient();
  const { data: editor } = await supabase
    .from("studios")
    .select(
      "editor_helpers, editor_framing, editor_monthly_limit, editor_platform_limit, editor_keep_days, editor_mode, editor_level, editor_model"
    )
    .eq("id", context.studio.id)
    .maybeSingle();

  return (
    <SectionShell
      intro="Cómo trabaja la edición con IA de las fotos que elige cada cliente: qué se edita, con cuánta exigencia y con qué modelo."
      title="Editor"
      tour="ajustes-editor"
    >
      <Panel className="max-w-3xl p-6">
        <EditorSettingsForm
          platformLimit={optionalNumber(editor?.editor_platform_limit)}
          settings={{
            choice: toChoice({
              mode: editor?.editor_mode,
              level: editor?.editor_level,
              model: editor?.editor_model,
            }),
            helpers: editor?.editor_helpers ?? true,
            framing: editor?.editor_framing ?? false,
            monthlyLimit: optionalNumber(editor?.editor_monthly_limit),
            keepDays: editor?.editor_keep_days ?? 30,
          }}
        />
      </Panel>
    </SectionShell>
  );
};

export default EditorSettingsPage;
