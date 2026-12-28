"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Progress } from "@repo/design-system/components/ui/progress";
import { CheckIcon, ImageDownIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { type SaveMethod, saveBatches } from "@/lib/delivery-download";
import type { DeliveredPhoto } from "../data";

/** Photos fetched at the same time. */
const PARALLEL = 3;
/** Between two downloads: browsers drop clicks that come together. */
const DOWNLOAD_GAP_MS = 400;

type Status =
  | { readonly step: "loading"; readonly loaded: number }
  | { readonly step: "ready"; readonly files: readonly File[] }
  | { readonly step: "failed" };

const LOADING: Status = { step: "loading", loaded: 0 };

const photosLabel = (count: number) =>
  count === 1 ? "1 foto" : `${count} fotos`;

/** The originals, as files with their own names. */
const fetchFiles = async (
  photos: readonly DeliveredPhoto[],
  urlOf: (photo: DeliveredPhoto) => string,
  onLoaded: () => void,
  signal: AbortSignal
) => {
  const files: File[] = [];
  let next = 0;
  const worker = async () => {
    while (next < photos.length) {
      const position = next;
      next += 1;
      const photo = photos[position] as DeliveredPhoto;
      // The route sends it to R2 (whose CORS allows the app).
      const response = await fetch(urlOf(photo), { signal });

      // A closed link redirects to the page: HTML, not a photo.
      if (!response.headers.get("content-type")?.startsWith("image/")) {
        throw new Error(`Photo ${photo.id}: ${response.status}`);
      }

      files[position] = new File([await response.blob()], photo.fileName, {
        type: "image/jpeg",
      });
      onLoaded();
    }
  };

  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return files;
};

const downloadFiles = async (files: readonly File[]) => {
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    await new Promise((resolve) => setTimeout(resolve, DOWNLOAD_GAP_MS));
  }
};

/**
 * «Guardar en mis fotos»: a phone keeps a ZIP among its files, not in its
 * gallery. So the photos go there directly, a batch per tap: the share
 * sheet only opens right after a tap, with the files already here.
 */
export const SavePhotos = ({
  method,
  photos,
  urlOf,
}: {
  readonly method: SaveMethod;
  readonly photos: readonly DeliveredPhoto[];
  readonly urlOf: (photo: DeliveredPhoto) => string;
}) => {
  const [open, setOpen] = useState(false);
  // Kept when the dialog closes, to go on from the same batch.
  const [batch, setBatch] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>(LOADING);
  const [saving, setSaving] = useState(false);
  const [batches] = useState(() => saveBatches(photos));
  const current = batches[batch];

  // `attempt` is not read: a new one fetches the batch again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  useEffect(() => {
    if (!(open && current)) {
      return;
    }

    const controller = new AbortController();
    let loaded = 0;
    setStatus(LOADING);
    fetchFiles(
      current,
      urlOf,
      () => {
        loaded += 1;
        setStatus({ step: "loading", loaded });
      },
      controller.signal
    )
      .then((files) => {
        if (!controller.signal.aborted) {
          setStatus({ step: "ready", files });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setStatus({ step: "failed" });
        }
      });

    return () => controller.abort();
  }, [attempt, current, open, urlOf]);

  const save = useCallback(
    async (files: readonly File[]) => {
      setSaving(true);

      try {
        if (method === "share") {
          await navigator.share({ files: [...files] });
        } else {
          await downloadFiles(files);
        }

        setStatus(LOADING);
        setBatch((value) => value + 1);
      } catch {
        // They closed the share sheet: the same photos stay ready.
      } finally {
        setSaving(false);
      }
    },
    [method]
  );

  const reopen = () => {
    if (!current) {
      setBatch(0);
    }
    setStatus(LOADING);
    setOpen(true);
  };

  return (
    <>
      <button
        className="entrega-button"
        data-save-photos
        data-solid
        onClick={reopen}
        type="button"
      >
        <ImageDownIcon />
        Guardar en mis fotos
      </button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent
          className="rounded-[min(var(--entrega-photo-radius),20px)]"
          data-save-dialog
        >
          <DialogHeader>
            <DialogTitle className="font-normal text-2xl">
              {current ? "Guardar en mis fotos" : "¡Listo!"}
            </DialogTitle>
            <DialogDescription className="text-base">
              {current
                ? `${method === "share" ? "Toca «Guardar» y, en el menú que se abre, elige «Guardar imágenes»." : "Toca «Guardar» y las verás en tu galería. Si el teléfono pregunta, permite descargar varias."}${batches.length > 1 ? ` Van por grupos: ${batch + 1} de ${batches.length}.` : ""}`
                : "Ya están todas. Búscalas en la galería de tu teléfono."}
            </DialogDescription>
          </DialogHeader>

          {current && status.step === "loading" ? (
            <div className="grid gap-2">
              <Progress
                aria-label="Preparando las fotos"
                value={(status.loaded / current.length) * 100}
              />
              <p className="text-muted-foreground text-sm">
                Preparando {status.loaded} de {photosLabel(current.length)}…
              </p>
            </div>
          ) : null}
          {current && status.step === "failed" ? (
            <p className="text-flare text-sm" role="alert">
              No pudimos traer las fotos. Revisa tu conexión y prueba otra vez.
            </p>
          ) : null}

          <DialogFooter>
            {current ? (
              <button
                className="entrega-button"
                data-solid
                disabled={status.step === "loading" || saving}
                onClick={() => {
                  if (status.step === "ready") {
                    save(status.files);
                  } else {
                    setAttempt((value) => value + 1);
                  }
                }}
                type="button"
              >
                {status.step === "failed"
                  ? "Probar otra vez"
                  : `Guardar ${photosLabel(current.length)}`}
              </button>
            ) : (
              <button
                className="entrega-button"
                data-solid
                onClick={() => setOpen(false)}
                type="button"
              >
                <CheckIcon />
                Cerrar
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
