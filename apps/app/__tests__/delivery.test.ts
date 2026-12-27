// @vitest-environment node
import { randomBytes } from "node:crypto";
import { crc32 as zlibCrc32 } from "node:zlib";
import { describe, expect, test } from "vitest";
import {
  crc32,
  formatBytes,
  GB,
  storageLevel,
  storageLimit,
} from "@/lib/delivery";

describe("storage of the deliveries", () => {
  test("5 GB in the trial, 100 GB after, plus the extra", () => {
    const limit = (billing_status: string, storage_extra_gb = 0) =>
      storageLimit({ billing_status, storage_extra_gb }) / GB;

    expect(limit("trialing")).toBe(5);
    expect(limit("active")).toBe(100);
    expect(limit("comp")).toBe(100);
    expect(limit("active", 200)).toBe(300);
    expect(limit("trialing", 100)).toBe(105);
  });

  test("warns from 80 % and is full at the limit", () => {
    expect(storageLevel(0, 100)).toBe("ok");
    expect(storageLevel(79, 100)).toBe("ok");
    expect(storageLevel(80, 100)).toBe("warning");
    expect(storageLevel(100, 100)).toBe("full");
    expect(storageLevel(101, 100)).toBe("full");
  });

  test("sizes read in MB and GB", () => {
    expect(formatBytes(0)).toBe("0 MB");
    expect(formatBytes(1)).toBe("1 MB");
    expect(formatBytes(340_200_000)).toBe("341 MB");
    expect(formatBytes(12_440_000_000)).toBe("12.4 GB");
    expect(formatBytes(100 * GB)).toBe("100 GB");
  });
});

describe("crc32", () => {
  test("the standard check value and the empty file", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcb_f4_39_26);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  test("the same as zlib on random bytes", () => {
    for (const size of [1, 255, 65_537]) {
      const bytes = randomBytes(size);
      expect(crc32(bytes)).toBe(zlibCrc32(bytes));
    }
  });
});
