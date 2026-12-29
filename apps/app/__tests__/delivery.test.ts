// @vitest-environment node
import { randomBytes } from "node:crypto";
import { crc32 as zlibCrc32 } from "node:zlib";
import { attachmentDisposition } from "@repo/storage/delivery";
import { describe, expect, test } from "vitest";
import {
  crc32,
  deadlineLabel,
  deliveryDeleteDate,
  deliveryExpiry,
  deliveryState,
  formatBytes,
  GB,
  isReminderDue,
  matchesDeliveryFilter,
  sessionDateLabel,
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

describe("the client's link", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  const sent = (expiresAt: string, purgedAt: string | null = null) => ({
    status: "sent",
    expiresAt,
    purgedAt,
  });

  test("draft, open, expired and purged", () => {
    const state = (delivery: Parameters<typeof deliveryState>[0]) =>
      deliveryState(delivery, now);

    expect(state({ status: "draft", expiresAt: null, purgedAt: null })).toBe(
      "draft"
    );
    expect(state(sent("2026-12-27T12:00:01Z"))).toBe("open");
    expect(state(sent("2026-12-27T12:00:00Z"))).toBe("expired");
    expect(state(sent("2026-12-01T00:00:00Z", "2026-12-09T00:00:00Z"))).toBe(
      "purged"
    );
  });

  test("closes after the studio's days, and the files go a week later", () => {
    const expiry = deliveryExpiry(90, now);

    expect(expiry).toBe("2027-03-27T12:00:00.000Z");
    expect(deliveryDeleteDate(expiry)?.toISOString()).toBe(
      "2027-04-03T12:00:00.000Z"
    );
    expect(deliveryDeleteDate(null)).toBeNull();
  });

  test("one reminder in the last week, only if nothing was downloaded", () => {
    const due = (
      expiresAt: string,
      marks: { downloadedAt?: string; remindedAt?: string } = {}
    ) =>
      isReminderDue(
        { ...sent(expiresAt), downloadedAt: null, remindedAt: null, ...marks },
        now
      );
    const soon = "2027-01-03T11:00:00Z";

    expect(due(soon)).toBe(true);
    expect(due("2027-01-04T12:00:00Z")).toBe(false);
    expect(due("2026-12-27T11:00:00Z")).toBe(false);
    expect(due(soon, { downloadedAt: "2026-12-20T00:00:00Z" })).toBe(false);
    expect(due(soon, { remindedAt: "2026-12-27T00:00:00Z" })).toBe(false);
  });

  test("filters of the list", () => {
    const item = {
      state: "open",
      downloaded: false,
      expiringSoon: false,
      searchText: "",
    } as const;

    expect(matchesDeliveryFilter(item, "waiting")).toBe(true);
    expect(
      matchesDeliveryFilter({ ...item, downloaded: true }, "waiting")
    ).toBe(false);
    expect(matchesDeliveryFilter(item, "expiring")).toBe(false);
    expect(matchesDeliveryFilter({ ...item, state: "purged" }, "expired")).toBe(
      true
    );
  });
});

test("a deadline a year away says the year", () => {
  const now = new Date("2026-12-27T15:00:00Z");
  const label = (days: number, month?: "short") =>
    deadlineLabel(deliveryExpiry(days, now), "America/New_York", month, now);

  expect(label(90)).toBe("27 de marzo");
  expect(label(365)).toBe("27 de diciembre de 2027");
  expect(label(365, "short")).toBe("27 dic 2027");
});

const LINE_BREAK = /[\r\n]/;

describe("the downloaded file's name", () => {
  test("keeps accents, and nothing can break out of the header", () => {
    expect(attachmentDisposition("Ñandú (1).jpg")).toBe(
      "attachment; filename=\"Nandu (1).jpg\"; filename*=UTF-8''%C3%91and%C3%BA%20%281%29.jpg"
    );
    const nasty = attachmentDisposition('a"\r\nb: c%.jpg');
    expect(nasty).toContain('filename="a___b: c_.jpg"');
    expect(nasty).not.toMatch(LINE_BREAK);
    expect(() => attachmentDisposition("a\ud83d.jpg")).not.toThrow();
  });
});

describe("the session's date on the cover", () => {
  const card = {
    hold_until: null,
    session_at: "2026-11-14T15:00:00Z",
    session_pending: false,
  };
  const label = (change: Partial<Record<keyof typeof card, unknown>> = {}) =>
    sessionDateLabel({ ...card, ...change } as never, "America/New_York");

  test("only a firm one: not to confirm, nor held for its deposit", () => {
    expect(label()).toBe("14 de noviembre de 2026");
    expect(label({ session_at: null })).toBeNull();
    expect(label({ session_pending: true })).toBeNull();
    expect(label({ hold_until: "2026-11-01T00:00:00Z" })).toBeNull();
  });
});
