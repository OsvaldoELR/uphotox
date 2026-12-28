import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeliveryStudio } from "@/components/delivery-cover";
import { DELIVERY_THEME_FONTS } from "@/components/delivery-fonts";
import { UpdateNotice } from "@/components/update-notice";
import { deadlineLabel } from "@/lib/delivery";
import { deliveryThemeStylesheet } from "@/lib/delivery-themes";
import { ClientDeliveryView } from "./components/client-delivery";
import { type ClientDelivery, loadClientDelivery } from "./data";

// Signed photo links: never cached.
export const dynamic = "force-dynamic";

interface ClientDeliveryPageProperties {
  readonly params: Promise<{ token: string }>;
}

/**
 * Client page: studio-branded (no Uphotox share image) and kept out of
 * search engines. The link preview shows a photo of the session.
 */
export const generateMetadata = async ({
  params,
}: ClientDeliveryPageProperties): Promise<Metadata> => {
  const delivery = await loadClientDelivery((await params).token);
  const title = delivery
    ? `Tus fotos · ${delivery.studioName}`
    : "Fotos no disponibles";
  const description = delivery
    ? `Las fotos de ${delivery.cardTitle}, para ver y descargar.`
    : "Este enlace no existe.";
  const cover = delivery?.cover?.photo.previewUrl;

  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "es_ES",
      title,
      description,
      siteName: delivery?.studioName,
      images: cover ? [{ url: cover }] : [],
    },
    twitter: {
      card: cover ? "summary_large_image" : "summary",
      title,
      description,
      images: cover ? [cover] : [],
    },
  };
};

/** Why the client cannot see the photos now, or null when they can. */
const closedReason = (delivery: ClientDelivery) => {
  switch (delivery.state) {
    case "expired":
      return {
        title: "El plazo para descargar terminó",
        message: `Tus fotos estuvieron disponibles hasta el ${delivery.expiresAt ? deadlineLabel(delivery.expiresAt, delivery.timeZone) : "día acordado"}. Escríbenos cuanto antes y vemos cómo ayudarte.`,
      };
    case "purged":
      return {
        title: "Estas fotos ya no están aquí",
        message:
          "El plazo para descargarlas terminó y se retiraron. Escríbenos y vemos cómo ayudarte.",
      };
    case "paused":
      return {
        title: "Tus fotos no están disponibles",
        message: "Ahora mismo no se pueden abrir. Escríbenos y te ayudamos.",
      };
    default:
      return delivery.state === "draft" || delivery.photos.length === 0
        ? {
            title: "Tus fotos aún no están listas",
            message: "Te avisaremos en cuanto puedas descargarlas.",
          }
        : null;
  }
};

const ClientDeliveryPage = async ({ params }: ClientDeliveryPageProperties) => {
  const delivery = await loadClientDelivery((await params).token);

  if (!delivery) {
    notFound();
  }

  const closed = closedReason(delivery);

  return (
    <>
      {/* Built only from the theme's fixed values (lib/delivery-themes.ts). */}
      <style>
        {deliveryThemeStylesheet(
          delivery.theme,
          DELIVERY_THEME_FONTS[delivery.theme]
        )}
      </style>
      {closed ? (
        <main className="entrega entrega-closed" data-theme={delivery.theme}>
          <DeliveryStudio
            logoUrl={delivery.brand.logoUrl}
            name={delivery.studioName}
          />
          <h1>{closed.title}</h1>
          <p>{closed.message}</p>
          {delivery.whatsappUrl ? (
            <a
              className="entrega-button"
              href={delivery.whatsappUrl}
              rel="noopener"
              target="_blank"
            >
              Escribir por WhatsApp
            </a>
          ) : null}
        </main>
      ) : (
        <>
          <ClientDeliveryView
            deadline={
              delivery.expiresAt
                ? deadlineLabel(delivery.expiresAt, delivery.timeZone)
                : null
            }
            delivery={delivery}
          />
          <UpdateNotice audience="client" />
        </>
      )}
    </>
  );
};

export default ClientDeliveryPage;
