import { describe, expect, test } from "vitest";
import {
  MAX_SAVE_BYTES,
  MAX_SAVE_PHOTOS,
  saveBatches,
  saveMethod,
  zipFileNames,
  zipName,
  zipParts,
} from "@/lib/delivery-download";

const photos = (...sizes: number[]) => sizes.map((bytes) => ({ bytes }));
const sizesOf = (groups: { bytes: number }[][]) =>
  groups.map((group) => group.map(({ bytes }) => bytes));

describe("the ZIPs of a delivery", () => {
  test("one when it fits, parts in order when it does not", () => {
    expect(sizesOf(zipParts(photos(4, 3, 3), 10))).toEqual([[4, 3, 3]]);
    expect(sizesOf(zipParts(photos(4, 3, 4, 9, 1, 1), 10))).toEqual([
      [4, 3],
      [4],
      [9, 1],
      [1],
    ]);
    expect(zipParts([])).toEqual([]);
  });

  test("names are safe and never repeat", () => {
    expect(
      zipFileNames([
        "Ñandú 1.jpg",
        "IMG_1.jpg",
        "img_1.JPG",
        "IMG_1 (2).JPG",
        "../../a:b?.jpg",
        "...",
      ])
    ).toEqual([
      "Ñandú 1.jpg",
      "IMG_1.jpg",
      "img_1 (2).JPG",
      "IMG_1 (2) (2).JPG",
      "_.._a_b_.jpg",
      "foto",
    ]);
  });

  test("the ZIP is called like the session", () => {
    expect(zipName("Recién nacido: Mateo", 1, 1)).toBe(
      "Recién nacido - Mateo.zip"
    );
    expect(zipName("Boda", 2, 3)).toBe("Boda (parte 2 de 3).zip");
    expect(zipName(" / ", 1, 1)).toBe("_.zip");
    expect(zipName("  ", 1, 1)).toBe("Fotos.zip");
  });
});

describe("saving to the phone's gallery", () => {
  test("in batches the phone can hold; a huge photo goes alone", () => {
    const small = saveBatches(
      photos(...new Array(MAX_SAVE_PHOTOS + 2).fill(1))
    );
    expect(small.map((batch) => batch.length)).toEqual([MAX_SAVE_PHOTOS, 2]);
    expect(sizesOf(saveBatches(photos(1, MAX_SAVE_BYTES + 5, 1)))).toEqual([
      [1],
      [MAX_SAVE_BYTES + 5],
      [1],
    ]);
  });

  test("by the share sheet on iPhone and iPad, as files on Android", () => {
    const method = (userAgent: string, touchPoints = 5, canShareFiles = true) =>
      saveMethod({ canShareFiles, touchPoints, userAgent });
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605";

    expect(method("Mozilla/5.0 (iPhone; CPU iPhone OS 26_1)")).toBe("share");
    expect(method(mac)).toBe("share"); // an iPad
    expect(method(mac, 0)).toBeNull();
    // A browser inside another app, without the share sheet: the ZIP.
    expect(method("Mozilla/5.0 (iPhone)", 5, false)).toBeNull();
    expect(method("Mozilla/5.0 (Linux; Android 16)")).toBe("download");
    expect(method("Mozilla/5.0 (Windows NT 10.0)", 10)).toBeNull();
  });
});
