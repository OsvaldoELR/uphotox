import { editPhotoKeys } from "@repo/storage/editor";
import { describe, expect, test } from "vitest";
import {
  downloadName,
  editLabel,
  editState,
  estimatedCost,
  formatCost,
  isExpiredEditPhoto,
  isInProgress,
  jpegSize,
  limitState,
  matchOriginals,
  monthStart,
  photosWithinLimit,
  statusUpdate,
  toChoice,
} from "@/lib/editor";

const picks = [
  { id: 1, fileName: "DSCF7325.jpg" },
  { id: 2, fileName: "DSCF7330.jpg" },
  { id: 3, fileName: "DSCF7341.jpg" },
];

describe("matchOriginals", () => {
  test("pairs exports with picks by name, ignoring extension case", () => {
    const result = matchOriginals(picks, [
      { name: "DSCF7325.JPG" },
      { name: "dscf7330.jpeg" },
    ]);

    expect(result.pairs.map((pair) => pair.photo.id)).toEqual([1, 2]);
    expect(result.missing.map((photo) => photo.fileName)).toEqual([
      "DSCF7341.jpg",
    ]);
    expect(result.notPicked).toEqual([]);
  });

  test("leaves out photos the client did not pick, repeats and non-JPGs", () => {
    const result = matchOriginals(picks, [
      { name: "DSCF7325.jpg" },
      { name: "DSCF7325.jpeg" },
      { name: "DSCF9999.jpg" },
      { name: "DSCF7330.tif" },
    ]);

    expect(result.pairs).toHaveLength(1);
    expect(result.notPicked.map((file) => file.name)).toEqual([
      "DSCF7325.jpeg",
      "DSCF9999.jpg",
    ]);
    expect(result.notJpeg.map((file) => file.name)).toEqual(["DSCF7330.tif"]);
    expect(result.missing).toHaveLength(2);
  });
});

describe("statusUpdate", () => {
  test("reads a finished photo", () => {
    expect(
      statusUpdate({
        state: "done",
        at: "2026-10-18T18:00:00.000Z",
        info: {
          review: { score: 6, comment: "  Falta la línea del suelo. " },
          needsReview: false,
          costs: { total: 0.186_123 },
        },
      })
    ).toEqual({
      status: "done",
      score: 6,
      needsReview: false,
      comment: "Falta la línea del suelo.",
      cost: 0.1861,
      finishedAt: "2026-10-18T18:00:00.000Z",
      winner: null,
    });
  });

  test("reads a failure with what it cost", () => {
    const update = statusUpdate(
      { state: "failed", error: "La IA no devolvió una imagen", cost: 0.37 },
      new Date("2026-10-18T18:00:00Z")
    );

    expect(update).toEqual({
      status: "failed",
      error: "La IA no devolvió una imagen",
      cost: 0.37,
      finishedAt: "2026-10-18T18:00:00.000Z",
    });
  });

  test("never trusts odd values", () => {
    const update = statusUpdate({
      state: "done",
      info: { review: { score: 42 }, costs: { total: -1 } },
    });

    expect(update).toMatchObject({ score: null, cost: 0, comment: null });
    expect(statusUpdate({ state: "failed" })).toMatchObject({
      error: "El servicio no pudo limpiar la foto.",
      cost: 0,
    });
    expect(statusUpdate({ state: "queued" })).toEqual({ status: "queued" });
    expect(statusUpdate({ state: "mystery" })).toBeNull();
  });
});

describe("editState", () => {
  test("a flagged finished photo reads «review»", () => {
    expect(editState({ status: "done", needsReview: true })).toBe("review");
    expect(editState({ status: "done", needsReview: false })).toBe("done");
    expect(editState({ status: "failed", needsReview: true })).toBe("failed");
  });

  test("in progress only once sent", () => {
    expect(isInProgress("uploading")).toBe(false);
    expect(isInProgress("queued")).toBe(true);
    expect(isInProgress("processing")).toBe(true);
    expect(isInProgress("done")).toBe(false);
  });
});

test("monthStart and formatCost", () => {
  expect(monthStart(new Date("2026-10-18T02:00:00Z"))).toBe(
    "2026-10-01T00:00:00.000Z"
  );
  expect(formatCost(5.7)).toBe("$5.70");
});

test("editPhotoKeys matches the SQL clean-up layout", () => {
  const keys = editPhotoKeys({ studioId: 4, galleryId: 9, id: 21 });

  expect(keys.prefix).toBe("editor/4/9/21/");
  expect(keys.original).toBe("editor/4/9/21/original.jpg");
  expect(keys.status).toBe("editor/4/9/21/status.json");
});

describe("jpegSize", () => {
  const segment = (marker: number, body: number[]) => [
    0xff,
    marker,
    Math.floor((body.length + 2) / 256),
    (body.length + 2) % 256,
    ...body,
  ];

  test("reads the frame header after EXIF and other segments", () => {
    const bytes = Uint8Array.from([
      0xff,
      0xd8,
      ...segment(0xe1, new Array(300).fill(7)),
      ...segment(0xdb, new Array(64).fill(1)),
      // SOF0: precision, height 7728, width 5152, components…
      ...segment(0xc0, [8, 0x1e, 0x30, 0x14, 0x20, 3, 1, 0x22, 0]),
    ]);

    expect(jpegSize(bytes)).toEqual({ width: 5152, height: 7728 });
  });

  test("progressive JPEGs and not-JPEGs", () => {
    const progressive = Uint8Array.from([
      0xff,
      0xd8,
      ...segment(0xc2, [8, 0x05, 0x46, 0x08, 0x00, 3, 1, 0x22, 0]),
    ]);

    expect(jpegSize(progressive)).toEqual({ width: 2048, height: 1350 });
    expect(jpegSize(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(
      jpegSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x10]))
    ).toBeNull();
  });
});

test("downloadName goes next to the original in the session folder", () => {
  expect(downloadName("DSCF7325.jpg")).toBe("DSCF7325-fondo.jpg");
  expect(downloadName("IMG_0042.JPEG")).toBe("IMG_0042-fondo.jpg");
});

test("limitState warns at 80 % and stops at the limit", () => {
  expect(limitState(50, null)).toEqual({
    reached: false,
    warning: false,
    left: null,
  });
  expect(limitState(7.9, 10)).toMatchObject({ reached: false, warning: false });
  expect(limitState(8, 10)).toMatchObject({ reached: false, warning: true });
  expect(limitState(10.5, 10)).toEqual({
    reached: true,
    warning: true,
    left: 0,
  });
});

describe("isExpiredEditPhoto", () => {
  const now = new Date("2026-11-30T12:00:00Z");

  test("finished photos go after the studio's keep days", () => {
    const photo = {
      status: "done",
      createdAt: "2026-10-01T10:00:00Z",
      finishedAt: "2026-10-31T14:00:00Z",
      keepDays: 30,
    };

    expect(isExpiredEditPhoto(photo, now)).toBe(false);
    expect(isExpiredEditPhoto({ ...photo, keepDays: 29 }, now)).toBe(true);
    expect(
      isExpiredEditPhoto({ ...photo, status: "failed", keepDays: 29 }, now)
    ).toBe(true);
  });

  test("abandoned uploads after two days, never photos in the cloud", () => {
    const photo = {
      createdAt: "2026-11-28T11:00:00Z",
      finishedAt: null,
      keepDays: 30,
    };

    expect(isExpiredEditPhoto({ ...photo, status: "uploading" }, now)).toBe(
      true
    );
    expect(
      isExpiredEditPhoto(
        { ...photo, status: "uploading", createdAt: "2026-11-29T12:00:00Z" },
        now
      )
    ).toBe(false);
    expect(
      isExpiredEditPhoto(
        { ...photo, status: "processing", createdAt: "2026-01-01T00:00:00Z" },
        now
      )
    ).toBe(false);
  });
});

describe("edit choices", () => {
  test("estimated cost per photo by mode, level and model", () => {
    expect(estimatedCost({ mode: "fondo", level: 1, model: "gpt" })).toBe(0.19);
    expect(estimatedCost({ mode: "completa", level: 1, model: "nbpro" })).toBe(
      0.26
    );
    expect(estimatedCost({ mode: "completa", level: 2, model: "gpt" })).toBe(
      0.76
    );
    expect(
      estimatedCost({ mode: "completa", level: 3, model: "gpt" })
    ).toBeCloseTo(1.26);
  });

  test("stored choices are made safe", () => {
    expect(toChoice({ mode: "completa", level: 3, model: "nbpro" })).toEqual({
      mode: "completa",
      level: 3,
      model: "nbpro",
    });
    expect(toChoice({ mode: "otro", level: 9, model: null })).toEqual({
      mode: "fondo",
      level: 1,
      model: "gpt",
    });
  });

  test("each card says how its photo was edited", () => {
    expect(
      editLabel({ mode: "completa", level: 1, model: "nbpro" }, null)
    ).toBe("Edición completa · Nano Banana Pro");
    expect(editLabel({ mode: "fondo", level: 2, model: "gpt" }, "gpt")).toBe(
      "Solo fondo · mejor de 2: GPT Image 2"
    );
    expect(editLabel({ mode: "completa", level: 3, model: "gpt" }, null)).toBe(
      "Edición completa · perfeccionista"
    );
  });

  test("the kept model is read from the service", () => {
    expect(
      statusUpdate({ state: "done", info: { chosen: "nbpro" } })
    ).toMatchObject({ winner: "nbpro" });
    expect(
      statusUpdate({ state: "done", info: { chosen: "dalle" } })
    ).toMatchObject({ winner: null });
  });
});

describe("photosWithinLimit", () => {
  test("no limit: every photo goes", () => {
    expect(photosWithinLimit(null, 999, [1, 2, 3])).toBe(3);
  });

  test("photos start while the estimated total is below the limit", () => {
    // 10 left: 4 + 4 = 8 < 10, the third starts (passes it a little), the
    // fourth does not.
    expect(photosWithinLimit(20, 10, [4, 4, 4, 4])).toBe(3);
  });

  test("nothing starts once spent plus queued reaches the limit", () => {
    expect(photosWithinLimit(20, 20, [0.1])).toBe(0);
    expect(photosWithinLimit(20, 25, [0.1, 0.1])).toBe(0);
  });

  test("a batch of 50 expensive photos can't run far past the cap", () => {
    const fifty = Array.from({ length: 50 }, () => 0.6);
    expect(photosWithinLimit(5, 0, fifty)).toBe(9);
  });
});
