import { CropMarks } from "@repo/design-system/components/hud/crop-marks";

const STAGES = ["Reserva recibida", "Agendada", "Fotos elegidas", "Entregada"];

const EVENTS = [
  "Ana reservó un Smash Cake desde tu formulario, con el paquete de 12 fotos.",
  "Le llegó el correo «Tu sesión está agendada», con tu WhatsApp.",
  "Eligió sus 12 fotos y la portada del libro desde su galería.",
  "Copiaste la lista para Lightroom y entregaste las fotos.",
];

/**
 * The landing's hero: one session crossing the studio's board, and what
 * Uphotox did at each stage (marketing.css animates it once).
 */
export const SessionJourney = () => (
  <figure
    aria-label="Una sesión recorre el tablero del estudio: reserva, agenda, elección de fotos y entrega"
    className="journey relative border bg-card/80 p-4 backdrop-blur-sm sm:p-6"
  >
    <CropMarks className="-inset-1" markClassName="size-4" />
    <div className="relative">
      <ol className="grid grid-cols-4 gap-2">
        {STAGES.map((stage) => (
          <li className="journey-stage flex flex-col gap-2" key={stage}>
            <span className="flex min-h-8 items-start gap-1.5 font-mono text-[9px] text-muted-foreground uppercase leading-tight tracking-[0.12em] sm:text-[10px]">
              <span className="journey-dot mt-0.5 size-2 shrink-0 rounded-full border border-signal-ink/50" />
              {stage}
            </span>
            <span className="h-24 border border-dashed bg-secondary/40 sm:h-28" />
          </li>
        ))}
      </ol>
      <div
        aria-hidden="true"
        className="journey-card corner-notch absolute bottom-0 left-0 flex h-24 w-[calc((100%-1.5rem)/4)] flex-col justify-between border bg-popover p-2 shadow-[0_0_0_1px_var(--signal),0_10px_24px_-14px_var(--glow)] [--notch:8px] sm:h-28 sm:p-2.5"
      >
        <span className="font-medium text-[11px] leading-tight sm:text-sm">
          Mateo · Smash Cake
        </span>
        <span className="text-[10px] text-muted-foreground leading-tight sm:text-xs">
          Ana García
        </span>
        <span className="font-mono text-[9px] text-signal-ink uppercase tracking-[0.1em] sm:text-[10px]">
          Sáb 10:00
        </span>
      </div>
    </div>
    <ul className="mt-5 grid gap-2 border-t pt-4 text-sm">
      {EVENTS.map((event) => (
        <li className="journey-event flex gap-2.5" key={event}>
          <span
            aria-hidden="true"
            className="mt-1.5 size-1.5 shrink-0 bg-signal-ink"
          />
          <span>{event}</span>
        </li>
      ))}
    </ul>
  </figure>
);
