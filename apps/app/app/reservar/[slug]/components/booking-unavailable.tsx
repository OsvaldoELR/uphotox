import { Button } from "@repo/design-system/components/ui/button";
import { CalendarHeartIcon } from "lucide-react";
import { StudioMark } from "@/components/studio-brand";

interface BookingUnavailableProperties {
  readonly logoUrl?: string | null;
  readonly message: string;
  readonly studioName?: string;
  readonly title: string;
  readonly whatsappUrl?: string | null;
}

/** Form switched off, studio paused or unknown address: what to do instead. */
export const BookingUnavailable = ({
  logoUrl,
  message,
  studioName,
  title,
  whatsappUrl,
}: BookingUnavailableProperties) => (
  <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
    {studioName ? (
      <StudioMark logoUrl={logoUrl ?? null} studioName={studioName} />
    ) : null}
    <CalendarHeartIcon className="size-9 text-signal-ink/60" />
    <h1 className="font-black font-mono text-xl uppercase tracking-wide">
      {title}
    </h1>
    <p className="max-w-sm text-muted-foreground text-sm">{message}</p>
    {whatsappUrl ? (
      <Button asChild variant="outline">
        <a href={whatsappUrl} rel="noopener" target="_blank">
          Escribir por WhatsApp
        </a>
      </Button>
    ) : null}
  </main>
);
