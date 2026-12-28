import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnnouncementBar } from "@/components/announcement-bar";
import { BrandStyle } from "@/components/studio-brand";
import { loadAnnouncements } from "@/lib/announcements-data";
import { loadPublicBookingForm } from "@/lib/booking-data";
import { dayKey } from "@/lib/dates";
import { getStudioContext } from "@/lib/studio";
import { turnstileSiteKey } from "@/lib/turnstile";
import { whatsappUrl } from "@/lib/whatsapp";
import { BookingFormView } from "./components/booking-form";
import { BookingUnavailable } from "./components/booking-unavailable";

// The catalog and the questions as they are now: never cached.
export const dynamic = "force-dynamic";

interface BookingPageProperties {
  readonly params: Promise<{ slug: string }>;
  readonly searchParams: Promise<{ embed?: string; vista?: string }>;
}

/**
 * Studio-branded page (no Uphotox share image; the studio's cover photo when
 * it has one), kept out of search engines.
 */
export const generateMetadata = async ({
  params,
}: BookingPageProperties): Promise<Metadata> => {
  const form = await loadPublicBookingForm((await params).slug);
  const title = form
    ? `${form.title} · ${form.studioName}`
    : "Formulario no disponible";
  const description =
    form?.intro?.slice(0, 200) ??
    (form
      ? `Reserva tu sesión con ${form.studioName}.`
      : "Este enlace no existe.");
  const cover = form?.coverUrl;

  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "es_ES",
      title,
      description,
      siteName: form?.studioName,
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

const BookingPage = async ({ params, searchParams }: BookingPageProperties) => {
  const form = await loadPublicBookingForm((await params).slug);

  if (!form) {
    notFound();
  }

  const contactUrl = form.studioWhatsapp
    ? whatsappUrl(
        form.studioWhatsapp,
        `Hola ${form.studioName}, quiero reservar una sesión.`
      )
    : null;

  const query = await searchParams;
  // Inside the studio's website (an iframe, see lib/booking-share).
  const embedded = query.embed === "1";
  // The studio can look at its form before switching it on.
  const wantsPreview = query.vista === "previa";
  const viewer = wantsPreview ? await getStudioContext() : null;
  const preview =
    !form.open &&
    viewer?.studio.id === form.studioId &&
    viewer.can("settings.manage");

  if (!(form.open || preview)) {
    return (
      <>
        <BrandStyle color={form.brand.color} />
        <BookingUnavailable
          logoUrl={form.brand.logoUrl}
          message="Ahora mismo no se pueden hacer reservas por aquí. Escríbenos y te ayudamos."
          studioName={form.studioName}
          title="Reservas cerradas"
          whatsappUrl={contactUrl}
        />
      </>
    );
  }

  if (form.catalog.sessionTypes.length === 0) {
    return (
      <>
        <BrandStyle color={form.brand.color} />
        <BookingUnavailable
          logoUrl={form.brand.logoUrl}
          message="Todavía no hay sesiones para reservar. Escríbenos y te contamos."
          studioName={form.studioName}
          title="Muy pronto"
          whatsappUrl={contactUrl}
        />
      </>
    );
  }

  return (
    <>
      <BrandStyle color={form.brand.color} />
      {/* Not inside the studio's own website (embedded): that page is theirs. */}
      {!embedded && (
        <AnnouncementBar
          items={await loadAnnouncements("booking", form.studioId)}
        />
      )}
      <BookingFormView
        embedded={embedded}
        form={{
          brand: { coverUrl: form.coverUrl, logoUrl: form.brand.logoUrl },
          catalog: form.catalog,
          countryCode: form.countryCode,
          deposit: form.deposit,
          emailRequired: form.emailRequired,
          intro: form.intro,
          questions: form.questions,
          schedule: form.schedule,
          slug: form.slug,
          studioName: form.studioName,
          studioWhatsapp: form.studioWhatsapp,
          thanks: form.thanks,
          timeZone: form.timeZone,
          title: form.title,
          today: dayKey(new Date(), form.timeZone),
        }}
        preview={preview}
        turnstileSiteKey={turnstileSiteKey()}
      />
    </>
  );
};

export default BookingPage;
