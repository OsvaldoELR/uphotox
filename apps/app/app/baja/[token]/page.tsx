import { createAdminClient } from "@repo/database/admin";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BrandStyle, StudioMark } from "@/components/studio-brand";
import { studioBrand } from "@/lib/brand-assets";
import { publicPageMetadata } from "@/lib/metadata";
import { UnsubscribeForm } from "./unsubscribe-form";

export const metadata: Metadata = {
  ...publicPageMetadata({
    title: "Correos del estudio",
    description: "Elige si quieres seguir recibiendo correos del estudio.",
  }),
  robots: { index: false, follow: false },
};

interface UnsubscribePageProperties {
  readonly params: Promise<{ token: string }>;
}

/**
 * The client's link at the foot of every campaign. No account: the token
 * names the client (service role, scoped to that client and its studio).
 */
const UnsubscribePage = async ({ params }: UnsubscribePageProperties) => {
  const parsed = z.uuid().safeParse((await params).token);

  if (!parsed.success) {
    notFound();
  }

  const { data: client } = await createAdminClient()
    .from("clients")
    .select(
      "email, unsubscribed_at, studio:studios(name, brand_color, brand_logo_path)"
    )
    .eq("email_token", parsed.data)
    .maybeSingle();

  if (!client?.studio) {
    notFound();
  }

  const brand = studioBrand(client.studio);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
      <BrandStyle color={brand.color} />
      <Panel className="grid w-full max-w-md gap-5 p-8">
        <StudioMark logoUrl={brand.logoUrl} studioName={client.studio.name} />
        <UnsubscribeForm
          email={client.email}
          studioName={client.studio.name}
          token={parsed.data}
          unsubscribed={Boolean(client.unsubscribed_at)}
        />
      </Panel>
    </main>
  );
};

export default UnsubscribePage;
