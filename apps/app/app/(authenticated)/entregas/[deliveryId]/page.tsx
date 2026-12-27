import { createClient } from "@repo/database/server";
import { isStorageConfigured, signedGetUrls } from "@repo/storage";
import { deliveryPhotoKeys } from "@repo/storage/delivery";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MAX_DELIVERY_PHOTOS } from "@/lib/delivery";
import { loadStudioStorage } from "@/lib/delivery-data";
import { compareFileNames } from "@/lib/gallery";
import { requireStudio } from "@/lib/studio";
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
        "id, studio_id, purged_at, card:cards!deliveries_card_id_studio_id_fkey(id, title, board_id, client:clients(full_name))"
      )
      .eq("id", deliveryId)
      .maybeSingle(),
    supabase
      .from("delivery_photos")
      .select("id, file_name, bytes")
      .eq("delivery_id", deliveryId)
      .not("uploaded_at", "is", null)
      .limit(MAX_DELIVERY_PHOTOS),
    canManage ? loadStudioStorage(context.studio.id) : null,
  ]);

  // RLS hides deliveries of other studios and of cards the member can't see.
  if (!delivery?.card) {
    notFound();
  }

  const storageReady = isStorageConfigured();
  const photos = [...(rows ?? [])].sort((a, b) =>
    compareFileNames(a.file_name, b.file_name)
  );
  const thumbnails =
    storageReady && !delivery.purged_at && photos.length
      ? await signedGetUrls(
          photos.map(
            (photo) =>
              deliveryPhotoKeys({
                studioId: delivery.studio_id,
                deliveryId,
                id: photo.id,
              }).thumbnail
          )
        )
      : [];

  return (
    <>
      <Header
        page={delivery.card.title}
        trail={[
          { label: "Panel", href: "/" },
          { label: "Entregas", href: "/entregas" },
        ]}
      />
      <DeliveryWorkspace
        canManage={canManage}
        card={{
          id: delivery.card.id,
          boardId: delivery.card.board_id,
          title: delivery.card.title,
          clientName: delivery.card.client?.full_name ?? null,
        }}
        deliveryId={delivery.id}
        photos={photos.map((photo, index) => ({
          id: photo.id,
          fileName: photo.file_name,
          bytes: photo.bytes,
          thumbnailUrl: thumbnails[index] ?? null,
        }))}
        purged={Boolean(delivery.purged_at)}
        storage={storage}
        storageReady={storageReady}
      />
    </>
  );
};

export default DeliveryPage;
