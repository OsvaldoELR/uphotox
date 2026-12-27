"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Progress } from "@repo/design-system/components/ui/progress";
import { cn } from "@repo/design-system/lib/utils";
import { ImageUpIcon } from "lucide-react";
import {
  type ChangeEvent,
  type DragEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  confirmDeliveryUploads,
  type PreparedDeliveryUpload,
  prepareDeliveryUploads,
} from "@/app/actions/deliveries";
import { crc32, MAX_DELIVERY_PHOTO_BYTES } from "@/lib/delivery";
import { isJpegName } from "@/lib/gallery";
import {
  mapLimit,
  screenCopies,
} from "../../../galerias/[galleryId]/components/prepare-photo";

/** Photos per server round trip: originals of ~20 MB, so few at a time. */
const CHUNK = 8;
/** Photos read in the browser at once (decoding is CPU- and memory-heavy). */
const DECODE_LIMIT = 2;
/** Photos uploading to R2 at once. */
const UPLOAD_LIMIT = 3;
/** A cut upload is tried again this many times, after a short pause. */
const UPLOAD_RETRIES = 2;
const RETRY_PAUSE_MS = 3000;

interface Problem {
  readonly name: string;
  readonly reason: string;
}

interface PreparedFile {
  readonly crc: number;
  readonly file: File;
  readonly height: number;
  readonly preview: Blob;
  readonly thumbnail: Blob;
  readonly width: number;
}

interface Counts {
  replaced: number;
  skipped: number;
  uploaded: number;
}

const pause = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

const put = async (url: string, body: Blob) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "PUT",
        body,
        headers: { "content-type": "image/jpeg" },
      });

      if (response.ok) {
        return;
      }

      throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      if (attempt >= UPLOAD_RETRIES) {
        throw error;
      }

      await pause(RETRY_PAUSE_MS * (attempt + 1));
    }
  }
};

/** The original stays as it is; only the screen copies are made here. */
const prepareFile = async (file: File): Promise<PreparedFile> => {
  const copies = await screenCopies(file);
  const crc = crc32(new Uint8Array(await file.arrayBuffer()));
  return { ...copies, crc, file };
};

/** JPGs to upload (once each), and what is left out and why. */
const sortSelection = (selected: readonly File[]) => {
  const files = new Map<string, File>();
  const problems: Problem[] = [];

  for (const file of selected) {
    if (!isJpegName(file.name)) {
      problems.push({ name: file.name, reason: "No es una foto JPG" });
    } else if (file.size > MAX_DELIVERY_PHOTO_BYTES) {
      problems.push({ name: file.name, reason: "Pesa más de 80 MB" });
    } else {
      files.set(file.name, file);
    }
  }

  return { files: [...files.values()], problems };
};

/** Sends the three files of each photo and returns the ids that arrived. */
const sendToStorage = async (
  targets: readonly PreparedDeliveryUpload[],
  prepared: readonly PreparedFile[],
  problems: Problem[],
  advance: (count?: number) => void
) => {
  const byName = new Map(prepared.map((item) => [item.file.name, item]));
  const sent: number[] = [];

  await mapLimit(targets, UPLOAD_LIMIT, async (target) => {
    const item = byName.get(target.name);

    try {
      if (!item) {
        throw new Error("missing");
      }

      await Promise.all([
        put(target.originalUrl, item.file),
        put(target.previewUrl, item.preview),
        put(target.thumbnailUrl, item.thumbnail),
      ]);
      sent.push(target.id);
    } catch {
      problems.push({ name: target.name, reason: "No se pudo subir" });
    }

    advance();
  });

  return sent;
};

/**
 * Reads, registers, uploads and confirms one chunk. Returns the reason when
 * the server refused it (no space, no access): the rest would fail too.
 */
const uploadChunk = async (
  deliveryId: number,
  chunk: readonly File[],
  counts: Counts,
  problems: Problem[],
  advance: (count?: number) => void
): Promise<string | null> => {
  const prepared = (
    await mapLimit(chunk, DECODE_LIMIT, async (file) => {
      try {
        return await prepareFile(file);
      } catch {
        problems.push({ name: file.name, reason: "No se pudo leer" });
        advance();
        return null;
      }
    })
  ).filter((item): item is PreparedFile => item !== null);

  if (prepared.length === 0) {
    return null;
  }

  const registered = await prepareDeliveryUploads(
    deliveryId,
    prepared.map((item) => ({
      name: item.file.name,
      bytes: item.file.size,
      previewBytes: item.preview.size,
      thumbnailBytes: item.thumbnail.size,
      crc32: item.crc,
      width: item.width,
      height: item.height,
    }))
  );

  if ("error" in registered) {
    for (const item of prepared) {
      problems.push({ name: item.file.name, reason: registered.error });
    }

    advance(prepared.length);
    return registered.error;
  }

  counts.skipped += registered.skipped.length;
  advance(registered.skipped.length);
  const sent = await sendToStorage(
    registered.uploads,
    prepared,
    problems,
    advance
  );

  if (sent.length === 0) {
    return null;
  }

  const confirmed = await confirmDeliveryUploads(deliveryId, sent);
  const names = new Map(
    registered.uploads.map((target) => [target.id, target.name])
  );
  const lost = "error" in confirmed ? sent : confirmed.failed;
  const replaces = new Set(registered.replaces);

  for (const photoId of sent) {
    const name = names.get(photoId) ?? String(photoId);

    if (lost.includes(photoId)) {
      problems.push({
        name,
        reason: "error" in confirmed ? confirmed.error : "No llegó completa",
      });
    } else if (replaces.has(name)) {
      counts.replaced += 1;
    } else {
      counts.uploaded += 1;
    }
  }

  return null;
};

const summary = (counts: Counts, failed: number) =>
  [
    counts.uploaded > 0 &&
      `${counts.uploaded} ${counts.uploaded === 1 ? "subida" : "subidas"}`,
    counts.replaced > 0 &&
      `${counts.replaced} ${counts.replaced === 1 ? "sustituida" : "sustituidas"}`,
    counts.skipped > 0 &&
      `${counts.skipped} ${counts.skipped === 1 ? "ya estaba" : "ya estaban"}`,
    failed > 0 && `${failed} con error`,
  ]
    .filter(Boolean)
    .join(" · ");

export const DeliveryUploader = ({
  deliveryId,
}: {
  readonly deliveryId: number;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{
    readonly done: number;
    readonly total: number;
  } | null>(null);
  const [problems, setProblems] = useState<readonly Problem[]>([]);
  const [dragging, setDragging] = useState(false);
  const working = progress !== null;

  // Leaving the page would cut the uploads in progress.
  useEffect(() => {
    if (!working) {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [working]);

  const upload = async (selected: File[]) => {
    const selection = sortSelection(selected);
    const { files } = selection;
    const found = [...selection.problems];
    const counts: Counts = { replaced: 0, skipped: 0, uploaded: 0 };
    let done = 0;

    const advance = (count = 1) => {
      done += count;
      setProgress({ done, total: files.length });
    };

    setProblems([]);
    setProgress({ done, total: files.length });

    try {
      for (let index = 0; index < files.length; index += CHUNK) {
        const refused = await uploadChunk(
          deliveryId,
          files.slice(index, index + CHUNK),
          counts,
          found,
          advance
        );

        if (refused) {
          for (const file of files.slice(index + CHUNK)) {
            found.push({ name: file.name, reason: refused });
          }

          break;
        }
      }
    } catch {
      found.push({
        name: "Subida interrumpida",
        reason: "Vuelve a intentarlo",
      });
    }

    setProgress(null);
    setProblems(found);

    const message = summary(counts, found.length);

    if (found.length) {
      toast.error(message);
    } else if (message) {
      toast.success(message);
    }
  };

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";

    if (files.length) {
      upload(files);
    }
  };

  const drop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);

    if (!working) {
      upload([...event.dataTransfer.files]);
    }
  };

  return (
    <div className="grid gap-3">
      <button
        className={cn(
          "flex flex-col items-center gap-2 border border-dashed bg-card px-6 py-10 text-center transition-colors",
          dragging
            ? "border-signal-ink bg-signal/10"
            : "hover:border-signal-ink/50 hover:bg-accent",
          working && "pointer-events-none opacity-60"
        )}
        disabled={working}
        onClick={() => input.current?.click()}
        onDragLeave={() => setDragging(false)}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDrop={drop}
        type="button"
      >
        <ImageUpIcon className="size-7 text-signal-ink/70" />
        <span className="font-bold font-mono text-xs uppercase tracking-[0.2em]">
          Arrastra aquí las fotos finales
        </span>
        <span className="max-w-md text-muted-foreground text-sm">
          O pulsa para elegirlas. JPG a tamaño completo, de hasta 80 MB: se
          guardan sin comprimir. Si corriges una, súbela con el mismo nombre y
          sustituye a la anterior.
        </span>
      </button>
      <input
        accept="image/jpeg"
        className="hidden"
        data-delivery-files
        multiple
        onChange={pick}
        ref={input}
        type="file"
      />

      {progress && (
        <output className="grid gap-2">
          <span className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
            <span>Subiendo fotos…</span>
            <span className="tabular-nums">
              {progress.done} / {progress.total}
            </span>
          </span>
          <Progress
            value={
              progress.total ? (progress.done / progress.total) * 100 : 100
            }
          />
          <span className="text-muted-foreground text-xs">
            No cierres esta página hasta que termine.
          </span>
        </output>
      )}

      {problems.length > 0 && (
        <div
          className="grid gap-2 border border-destructive/30 p-3"
          data-upload-problems
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] text-destructive uppercase tracking-[0.16em]">
              {problems.length} sin subir
            </span>
            <Button onClick={() => setProblems([])} size="sm" variant="ghost">
              Cerrar
            </Button>
          </div>
          <ul className="grid max-h-40 gap-1 overflow-y-auto text-sm">
            {problems.map((problem) => (
              <li
                className="flex justify-between gap-3"
                key={`${problem.name}·${problem.reason}`}
              >
                <span className="truncate">{problem.name}</span>
                <span className="text-right text-muted-foreground">
                  {problem.reason}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">
            Vuelve a arrastrar esas fotos: las que ya subieron se saltan.
          </p>
        </div>
      )}
    </div>
  );
};
