"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { ImagePlusIcon, SparklesIcon, XIcon } from "lucide-react";
import Image from "next/image";
import {
  type ChangeEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import { applyCatalogProposal, proposeCatalog } from "@/app/actions/catalog-ai";
import { QUESTION_KIND_LABELS, type QuestionDraft } from "@/lib/booking";
import { packageSummary } from "@/lib/catalog";
import {
  type CatalogReview,
  initialSelection,
  MAX_AI_IMAGES,
  MAX_AI_TEXT,
  proposalSummary,
  type ReviewEntry,
  selectedProposal,
} from "@/lib/catalog-ai";
import { compressImage } from "@/lib/compress-image";
import { formatMoney } from "@/lib/gallery";

/** Under the server action's 1 MB body, with the text. */
const MAX_IMAGES_BYTES = 900 * 1024;

const sectionTitle = "font-bold font-mono text-sm uppercase tracking-[0.12em]";
const smallLabel =
  "font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]";

const PLACEHOLDER = `Por ejemplo:
Smash Cake
- $485: 12 fotos + libro 6x6, pastel incluido, 2 vestuarios
- $625: 20 fotos + libro 8x8, sesión de bañera, 3 vestuarios
Embarazadas
- $375: 12 fotos editadas, 1 hora, estudio o exterior
Extras: maquillaje $180, milk bath $100
Para reservar, depósito de $100.`;

interface Picked {
  readonly file: File;
  readonly url: string;
}

/** Screenshots shrunk until they fit in one request. */
const shrinkAll = async (files: readonly File[]) => {
  for (const [side, quality] of [
    [1600, 0.8],
    [1280, 0.7],
    [1024, 0.6],
  ] as const) {
    const out = await Promise.all(
      files.map((file, index) =>
        compressImage(file, {
          jpeg: true,
          maxSide: side,
          name: `precios-${index + 1}`,
          quality,
        })
      )
    );

    if (out.reduce((sum, file) => sum + file.size, 0) <= MAX_IMAGES_BYTES) {
      return out;
    }
  }

  return null;
};

const Row = ({
  checked,
  children,
  disabled,
  entry,
  onToggle,
}: {
  readonly checked: boolean;
  readonly children: ReactNode;
  readonly disabled?: boolean;
  readonly entry: ReviewEntry<unknown>;
  readonly onToggle: (key: string) => void;
}) => {
  const id = `ai-${entry.key}`;

  return (
    <div
      className={cn(
        "flex items-start gap-3 border bg-card p-3",
        (entry.exists || disabled) && "opacity-60"
      )}
      data-ai-entry={entry.key}
    >
      <Checkbox
        checked={!entry.exists && checked}
        className="mt-0.5"
        disabled={entry.exists || disabled}
        id={id}
        onCheckedChange={() => onToggle(entry.key)}
      />
      <label
        className="grid min-w-0 flex-1 cursor-pointer gap-0.5"
        htmlFor={id}
      >
        {children}
        {entry.exists ? (
          <span className="text-muted-foreground text-xs">Ya lo tienes.</span>
        ) : null}
      </label>
    </div>
  );
};

const QuestionText = ({ question }: { readonly question: QuestionDraft }) => (
  <>
    <span className="text-sm">{question.label}</span>
    <span className="text-muted-foreground text-xs">
      {[
        QUESTION_KIND_LABELS[question.kind],
        question.required ? "obligatoria" : "opcional",
        question.role === "title" ? "título de la tarjeta" : null,
        question.options?.join(" · "),
      ]
        .filter(Boolean)
        .join(" · ")}
    </span>
  </>
);

const Review = ({
  onToggle,
  review,
  selected,
}: {
  readonly onToggle: (key: string) => void;
  readonly review: CatalogReview;
  readonly selected: ReadonlySet<string>;
}) => (
  <div className="grid gap-6">
    {review.notes ? (
      <p className="border border-flare/40 bg-flare/5 p-3 text-sm">
        <span className="font-medium">La IA avisa: </span>
        {review.notes}
      </p>
    ) : null}
    {review.sessionTypes.map((type) => {
      const typeOn = selected.has(type.key);

      return (
        <section className="grid gap-2" data-ai-type={type.key} key={type.key}>
          <div className="flex items-start gap-3">
            <Checkbox
              checked={typeOn}
              className="mt-1"
              id={`ai-${type.key}`}
              onCheckedChange={() => onToggle(type.key)}
            />
            <label className="grid gap-0.5" htmlFor={`ai-${type.key}`}>
              <span className={sectionTitle}>{type.item.name}</span>
              <span className="text-muted-foreground text-xs">
                {type.exists
                  ? "Ya tienes esta sesión: lo nuevo se añade a ella."
                  : "Sesión nueva."}
              </span>
            </label>
          </div>
          {type.item.description && !type.exists ? (
            <p className="whitespace-pre-line pl-7 text-muted-foreground text-xs">
              {type.item.description}
            </p>
          ) : null}
          <div className="grid gap-1.5 pl-7">
            {type.packages.map((entry) => (
              <Row
                checked={selected.has(entry.key)}
                disabled={!typeOn}
                entry={entry}
                key={entry.key}
                onToggle={onToggle}
              >
                <span className="font-medium text-sm">{entry.item.name}</span>
                <span className="font-mono text-[11px] text-signal-ink">
                  {packageSummary(entry.item)}
                </span>
                {entry.item.description ? (
                  <span className="text-muted-foreground text-xs">
                    {entry.item.description}
                  </span>
                ) : null}
              </Row>
            ))}
            {type.questions.length > 0 ? (
              <span className={cn(smallLabel, "mt-2")}>
                Preguntas del formulario
              </span>
            ) : null}
            {type.questions.map((entry) => (
              <Row
                checked={selected.has(entry.key)}
                disabled={!typeOn}
                entry={entry}
                key={entry.key}
                onToggle={onToggle}
              >
                <QuestionText question={entry.item} />
              </Row>
            ))}
          </div>
        </section>
      );
    })}
    {review.extras.length > 0 ? (
      <section className="grid gap-2">
        <span className={sectionTitle}>Extras</span>
        {review.extras.map((entry) => (
          <Row
            checked={selected.has(entry.key)}
            entry={entry}
            key={entry.key}
            onToggle={onToggle}
          >
            <span className="font-medium text-sm">{entry.item.name}</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              <span className="text-signal-ink">
                +{formatMoney(entry.item.price)}
              </span>
              {" · "}
              {entry.item.sessionType
                ? `solo ${entry.item.sessionType}`
                : "todas las sesiones"}
            </span>
          </Row>
        ))}
      </section>
    ) : null}
    {review.commonQuestions.length > 0 ? (
      <section className="grid gap-2">
        <span className={sectionTitle}>Preguntas para todas las sesiones</span>
        {review.commonQuestions.map((entry) => (
          <Row
            checked={selected.has(entry.key)}
            entry={entry}
            key={entry.key}
            onToggle={onToggle}
          >
            <QuestionText question={entry.item} />
            {entry.item.kind === "consent" && entry.item.help ? (
              <span className="whitespace-pre-line text-muted-foreground text-xs">
                {entry.item.help}
              </span>
            ) : null}
          </Row>
        ))}
      </section>
    ) : null}
  </div>
);

/**
 * Ajustes → Catálogo → «Crear con IA»: paste the price list or upload
 * screenshots, review what the AI proposes and add what you tick. Questions
 * go to the booking form (created off if missing).
 */
export const CatalogAi = ({
  available,
  existingTypes,
  prominent,
}: {
  readonly available: boolean;
  /** Names of the studio's session types, for the summary. */
  readonly existingTypes: readonly string[];
  /** Empty catalog: the button leads. */
  readonly prominent: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [images, setImages] = useState<readonly Picked[]>([]);
  const [review, setReview] = useState<CatalogReview | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  // Free the previews' memory when they go.
  useEffect(
    () => () => {
      for (const image of images) {
        URL.revokeObjectURL(image.url);
      }
    },
    [images]
  );

  const chosen = useMemo(
    () => (review ? selectedProposal(review, selected) : null),
    [review, selected]
  );
  const summary = chosen ? proposalSummary(chosen, existingTypes) : "nada";
  const nothing = summary === "nada";

  const pickImages = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    const room = MAX_AI_IMAGES - images.length;

    if (files.length > room) {
      toast.error(`Como máximo ${MAX_AI_IMAGES} imágenes.`);
    }

    setImages([
      ...images,
      ...files
        .slice(0, Math.max(0, room))
        .map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };

  const propose = () =>
    startTransition(async () => {
      let files: File[] = [];

      try {
        files = (await shrinkAll(images.map((image) => image.file))) ?? [];
      } catch {
        toast.error(
          "No se pudo leer una de las imágenes. Prueba con JPG o PNG."
        );
        return;
      }

      if (images.length > 0 && files.length === 0) {
        toast.error("Las imágenes pesan demasiado. Quita alguna.");
        return;
      }

      const data = new FormData();
      data.set("text", text);

      for (const file of files) {
        data.append("images", file);
      }

      const result = await proposeCatalog(data);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      setReview(result.review);
      setSelected(initialSelection(result.review));
    });

  const apply = () =>
    startTransition(async () => {
      if (!chosen) {
        return;
      }

      const result = await applyCatalogProposal(chosen);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(`Añadido: ${result.summary}`, {
        description:
          "Revísalo y retócalo en Ofertas y en Formulario de reserva.",
      });
      setOpen(false);
      setReview(null);
      setText("");
      setImages([]);
    });

  const toggle = (key: string) => {
    const next = new Set(selected);

    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }

    setSelected(next);
  };

  return (
    <>
      <Button
        className="w-fit"
        data-catalog-ai
        data-tour="offers-ai"
        onClick={() => setOpen(true)}
        size={prominent ? "default" : "sm"}
        variant={prominent ? "default" : "outline"}
      >
        <SparklesIcon />
        Crear con IA
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {review ? "Revisa lo que propone la IA" : "Crear con IA"}
            </DialogTitle>
            <DialogDescription>
              {review
                ? "Revisa sobre todo los precios (la IA puede leer mal una imagen) y marca lo que quieres añadir. Lo que ya tienes no se repite, y luego puedes retocarlo todo."
                : "Pega tu lista de precios o sube capturas de tus publicaciones de precios. La IA propone tus sesiones, paquetes, extras y las preguntas del formulario; tú eliges qué se añade."}
            </DialogDescription>
          </DialogHeader>
          {available ? null : (
            <p className="text-flare text-sm">
              La IA todavía no está disponible en Uphotox.
            </p>
          )}
          {review ? (
            <div className="grid gap-6">
              <Review onToggle={toggle} review={review} selected={selected} />
              <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-popover pt-4">
                <Button
                  data-ai-apply
                  disabled={pending || nothing}
                  onClick={apply}
                >
                  {pending ? "Añadiendo…" : `Añadir ${summary}`}
                </Button>
                <Button
                  disabled={pending}
                  onClick={() => setReview(null)}
                  variant="ghost"
                >
                  Volver
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor="ai-text">Tu lista de precios</Label>
                <Textarea
                  className="min-h-44"
                  id="ai-text"
                  maxLength={MAX_AI_TEXT}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={PLACEHOLDER}
                  value={text}
                />
              </div>
              <div className="grid gap-2">
                <Label>Capturas (opcional, hasta {MAX_AI_IMAGES})</Label>
                <input
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  data-ai-images
                  multiple
                  onChange={pickImages}
                  ref={input}
                  type="file"
                />
                <div className="flex flex-wrap gap-2">
                  {images.map((image, index) => (
                    <div className="relative" key={image.url}>
                      <Image
                        alt={`Captura ${index + 1}`}
                        className="size-24 border object-cover"
                        height={96}
                        src={image.url}
                        unoptimized
                        width={96}
                      />
                      <button
                        aria-label={`Quitar la captura ${index + 1}`}
                        className="absolute top-1 right-1 grid size-6 place-content-center bg-background/90"
                        onClick={() =>
                          setImages(images.filter((other) => other !== image))
                        }
                        type="button"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </div>
                  ))}
                  {images.length < MAX_AI_IMAGES ? (
                    <button
                      className="flex size-24 flex-col items-center justify-center gap-1 border border-dashed text-muted-foreground hover:text-signal-ink"
                      onClick={() => input.current?.click()}
                      type="button"
                    >
                      <ImagePlusIcon className="size-5" />
                      <span className="font-mono text-[9px] uppercase tracking-[0.14em]">
                        Añadir
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  data-ai-propose
                  disabled={
                    pending ||
                    !available ||
                    (text.trim() === "" && images.length === 0)
                  }
                  onClick={propose}
                >
                  <SparklesIcon />
                  {pending ? "Leyendo…" : "Proponer"}
                </Button>
                {pending ? (
                  <span className="text-muted-foreground text-sm">
                    Puede tardar hasta un minuto.
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
