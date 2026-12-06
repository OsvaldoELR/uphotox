interface CompressOptions {
  /** Always JPEG (link previews read it everywhere). */
  readonly jpeg?: boolean;
  /** Longest side in pixels. */
  readonly maxSide?: number;
  /** File name without extension. */
  readonly name?: string;
  /**
   * Always PNG, keeping transparency (logos): they go in client emails, and
   * Outlook and Gmail either break WebP or paint its transparency black.
   */
  readonly png?: boolean;
  readonly quality?: number;
}

/** Card thumbnail: sharp at 2x on a 288px card. */
const DEFAULTS = { maxSide: 640, quality: 0.75, name: "cover" };

const EXTENSIONS: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });

const encodeBest = async (
  canvas: HTMLCanvasElement,
  { jpeg, png, quality }: CompressOptions & { quality: number }
) => {
  if (png) {
    return encode(canvas, "image/png", quality);
  }

  if (jpeg) {
    return encode(canvas, "image/jpeg", quality);
  }

  // Browsers that cannot encode WebP silently return PNG.
  const webp = await encode(canvas, "image/webp", quality);

  return webp?.type === "image/webp"
    ? webp
    : encode(canvas, "image/jpeg", quality);
};

/**
 * Shrinks a photo (straight from a camera or phone) in the browser, so only
 * a few dozen or hundred KB are uploaded. EXIF orientation is applied so
 * portrait phone photos are not rotated. Without options: a card thumbnail.
 */
export const compressImage = async (
  file: File,
  options: CompressOptions = {}
): Promise<File> => {
  const maxSide = options.maxSide ?? DEFAULTS.maxSide;
  const quality = options.quality ?? DEFAULTS.quality;
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    bitmap.close();
    throw new Error("Canvas 2D no disponible");
  }

  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await encodeBest(canvas, { ...options, quality });

  if (!blob) {
    throw new Error("No se pudo comprimir la imagen");
  }

  const extension = EXTENSIONS[blob.type] ?? "jpg";
  return new File([blob], `${options.name ?? DEFAULTS.name}.${extension}`, {
    type: blob.type,
  });
};
