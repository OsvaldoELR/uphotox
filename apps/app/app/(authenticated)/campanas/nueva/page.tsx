import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadCampaignOptions } from "@/lib/campaign-data";
import { presetById } from "@/lib/campaign-presets";
import { EMPTY_AUDIENCE } from "@/lib/campaigns";
import { requirePermission } from "@/lib/studio";
import { Header } from "../../components/header";
import { CampaignEditor } from "../components/campaign-editor";

export const metadata: Metadata = {
  title: "Nueva campaña · Uphotox",
  description: "Prepara un correo para tus clientes.",
};

interface NewCampaignPageProperties {
  readonly searchParams: Promise<{ plantilla?: string }>;
}

const NewCampaignPage = async ({ searchParams }: NewCampaignPageProperties) => {
  const context = await requirePermission("campaigns.manage");
  const preset = presetById((await searchParams).plantilla);

  if (!preset) {
    redirect("/campanas");
  }

  const supabase = await createClient();
  const [options, { data: studio }] = await Promise.all([
    loadCampaignOptions(createAdminClient(), context.studio.id),
    supabase
      .from("studios")
      .select("email_campaigns_enabled")
      .eq("id", context.studio.id)
      .single(),
  ]);
  const bookingButton = preset.button.link === "booking" && options.bookingUrl;

  return (
    <>
      <Header
        page={preset.name}
        trail={[
          { label: "Panel", href: "/" },
          { label: "Campañas", href: "/campanas" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <CampaignEditor
          channelOn={Boolean(studio?.email_campaigns_enabled)}
          draft={{
            id: null,
            kind: preset.kind,
            name: preset.name,
            subject: preset.subject,
            heading: preset.heading,
            body: preset.body,
            buttonLabel:
              bookingButton || preset.button.link === "none"
                ? preset.button.label
                : "",
            buttonUrl: bookingButton ? (options.bookingUrl ?? "") : "",
            audience: EMPTY_AUDIENCE,
            trigger:
              preset.trigger ??
              (preset.kind === "automation" && options.stages[0]
                ? {
                    type: "stage",
                    stageId: options.stages.at(-1)?.id ?? options.stages[0].id,
                    daysAfter: 7,
                  }
                : null),
            enabled: false,
          }}
          memberEmail={context.member.email}
          options={options}
        />
      </div>
    </>
  );
};

export default NewCampaignPage;
