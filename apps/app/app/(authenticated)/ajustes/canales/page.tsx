import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { campaignSender, campaignsCanSend } from "@/lib/campaign-send";
import { requirePermission } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { ChannelsSettings } from "./channels-settings";

export const metadata: Metadata = {
  title: "Canales · Ajustes · Uphotox",
  description: "Por dónde habla el estudio con sus clientes.",
};

const ChannelsPage = async () => {
  const context = await requirePermission("settings.manage");
  const supabase = await createClient();
  const { data: studio } = await supabase
    .from("studios")
    .select("email_campaigns_enabled, postal_address")
    .eq("id", context.studio.id)
    .single();

  return (
    <SectionShell
      intro="Enciende los canales por los que tu estudio habla con sus clientes. Con el correo encendido puedes escribirles desde «Marketing»: envíos a quien elijas y correos automáticos por cumpleaños, fecha de parto o etapa."
      title="Canales"
      tour="ajustes-canales"
    >
      <ChannelsSettings
        email={{
          enabled: Boolean(studio?.email_campaigns_enabled),
          postalAddress: studio?.postal_address ?? "",
          ready: campaignsCanSend(),
          sender: campaignSender(context.studio.name),
        }}
        hasWhatsapp={Boolean(context.studio.whatsapp)}
      />
    </SectionShell>
  );
};

export default ChannelsPage;
