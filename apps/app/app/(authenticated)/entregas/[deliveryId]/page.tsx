import { createClient } from "@repo/database/server";
import { isStorageConfigured, signedGetUrls } from "@repo/storage";
import { deliveryPhotoKeys } from "@repo/storage/delivery";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DELIVERY_THEME_FONTS } from "@/components/delivery-fonts";
import { studioBrand } from "@/lib/brand-assets";
import {
  deliveryState,
  MAX_DELIVERY_PHOTOS,
  sessionDateLabel,
} from "@/lib/delivery";
import { studioStorage } from "@/lib/delivery-data";
import { clientDeliveryUrl } from "@/lib/delivery-link";
import { deliveryTheme, isDeliveryTheme } from "@/lib/delivery-themes";
import { isEmailEnabled } from "@/lib/email";
import { compareFileNames } from "@/lib/gallery";
import { requireStudio } from "@/lib/studio";
import { clientWhatsappDigits, whatsappUrl } from "@/lib/whatsapp";
import { Header } from "../../components/header";
import { DeliveryWorkspace } from "./components/delivery-workspace";

export const metadata: Metadata = {
  title: "Entrega · Uphotox",
  description: "Las fotos finales de una sesión.",
};

interface DeliveryPageProperties {
  readonly params: Promise<{ deliveryId: string }>;
}

const DeliveryPage = async ({ params }: DeliveryPageProperties) => {
  const context = await requireStudio();
  const canManage = context.can("deliveries.manage");

  if (!(canManage || context.can("deliveries.view"))) {
    notFound();
  }

  const deliveryId = Number((await params).deliveryId);

  if (!Number.isSafeInteger(deliveryId) || deliveryId <= 0) {
    notFound();
  }

  const supabase = await createClient();
  const [{ data: delivery }, { data: rows }, storage] = await Promise.all([
    supabase
      .from("deliveries")
      .select(
        "id, studio_id, token, status, expires_at, first_viewed_at, downloaded_at, purged_at, theme, cover_photo_id, cover_x, cover_y, studio:studios(name, delivery_days, delivery_theme, brand_logo_path), card:cards!deliveries_card_id_studio_id_fkey(id, title, board_id, session_at, session_pending, hold_until, client:clients(full_name, email, phone))"
      )
      .eq("id", deliveryId)
      .maybeSingle(),
    supabase
      .from("delivery_photos")
      .select("id, file_name, bytes, width, height")
      .eq("delivery_id", deliveryId)
      .not("uploaded_at", "is", null)
      .limit(MAX_DELIVERY_PHOTOS),
    canManage ? studioStorage(context.studio.id) : null,
  ]);

  // RLS hides deliveries of other studios and of cards the member can't see.
  if (!delivery?.card) {
    notFound();
  }

  const storageReady = isStorageConfigured();
  const photos = [...(rows ?? [])].sort((a, b) =>
    compareFileNames(a.file_name, b.file_name)
  );
  // Thumbnail and screen copy of each (the cover's preview needs the second).
  const urls =
    storageReady && !delivery.purged_at && photos.length
      ? await signedGetUrls(
          photos.flatMap((photo) => {
            const keys = deliveryPhotoKeys({
              studioId: delivery.studio_id,
              deliveryId,
              id: photo.id,
            });
            return [keys.thumbnail, keys.preview];
          })
        )
      : [];

  const { card } = delivery;
  const { data: stage } = await supabase
    .from("board_stages")
    .select("name")
    .eq("board_id", card.board_id)
    .eq("gallery_role", "delivered")
    .maybeSingle();
  const firstName = card.client?.full_name.trim().split(" ")[0] ?? "";
  const clientUrl = clientDeliveryUrl(delivery.token);
  const clientDigits = clientWhatsappDigits(card.client?.phone);

  return (
    <>
      <Header
        page={card.title}
        tour="entrega"
        trail={[
          { label: "Panel", href: "/" },
          { label: "Entregas", href: "/entregas" },
        ]}
      />
      <DeliveryWorkspace
        canManage={canManage}
        card={{
          id: card.id,
          boardId: card.board_id,
          title: card.title,
          clientName: card.client?.full_name ?? null,
        }}
        deliveryId={delivery.id}
        look={{
          choice: {
            photoId: delivery.cover_photo_id,
            x: delivery.cover_x,
            y: delivery.cover_y,
          },
          date: sessionDateLabel(card, context.studio.timeZone),
          fonts: DELIVERY_THEME_FONTS,
          logoUrl: studioBrand(delivery.studio).logoUrl,
          studioName: delivery.studio?.name ?? "",
          studioTheme: deliveryTheme(null, delivery.studio?.delivery_theme),
          theme: isDeliveryTheme(delivery.theme) ? delivery.theme : null,
        }}
        photos={photos.map((photo, index) => ({
          id: photo.id,
          fileName: photo.file_name,
          bytes: photo.bytes,
          width: photo.width,
          height: photo.height,
          thumbnailUrl: urls[index * 2] ?? null,
          previewUrl: urls[index * 2 + 1] ?? null,
        }))}
        share={{
          client: {
            email: card.client?.email ?? null,
            firstName,
            whatsappUrl: clientDigits
              ? whatsappUrl(
                  clientDigits,
                  `Hola${firstName ? ` ${firstName}` : ""}, tus fotos de «${card.title}» están listas. Puedes verlas y descargarlas aquí: ${clientUrl}`
                )
              : null,
          },
          clientUrl,
          days: delivery.studio?.delivery_days ?? 90,
          downloadedAt: delivery.downloaded_at,
          emailEnabled: isEmailEnabled(),
          expiresAt: delivery.expires_at,
          stageName: context.can("cards.move") ? (stage?.name ?? null) : null,
          viewedAt: delivery.first_viewed_at,
        }}
        state={deliveryState({
          status: delivery.status,
          expiresAt: delivery.expires_at,
          purgedAt: delivery.purged_at,
        })}
        storage={storage}
        storageReady={storageReady}
      />
    </>
  );
};

export default DeliveryPage;
