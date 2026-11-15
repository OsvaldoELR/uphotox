import { describe, expect, test } from "vitest";
import {
  fullGalleryStatus,
  type GalleryListItem,
  isExpiringSoon,
  isGalleryFilter,
  matchesFilter,
  matchesSearch,
  searchKey,
} from "../lib/gallery-list";

const item = (over: Partial<GalleryListItem> = {}): GalleryListItem => ({
  extras: 0,
  fullGallery: "none",
  hasProducts: false,
  searchText: searchKey("Mateo · Smash Cake Ána García"),
  state: "open",
  expiringSoon: false,
  ...over,
});

describe("gallery list filters", () => {
  test("full gallery: asked, then delivered", () => {
    expect(fullGalleryStatus({ requestedAt: null, deliveredAt: null })).toBe(
      "none"
    );
    expect(
      fullGalleryStatus({ requestedAt: "2026-11-01", deliveredAt: null })
    ).toBe("requested");
    expect(
      fullGalleryStatus({
        requestedAt: "2026-11-01",
        deliveredAt: "2026-11-05",
      })
    ).toBe("delivered");
    expect(
      matchesFilter(item({ fullGallery: "requested" }), "full-requested")
    ).toBe(true);
    expect(
      matchesFilter(item({ fullGallery: "delivered" }), "full-requested")
    ).toBe(false);
  });

  test("state, extras, products and expiring", () => {
    expect(matchesFilter(item({ state: "submitted" }), "submitted")).toBe(true);
    expect(matchesFilter(item({ state: "draft" }), "open")).toBe(false);
    expect(matchesFilter(item({ extras: 2 }), "extras")).toBe(true);
    expect(matchesFilter(item(), "extras")).toBe(false);
    expect(matchesFilter(item({ hasProducts: true }), "products")).toBe(true);
    expect(matchesFilter(item({ expiringSoon: true }), "expiring")).toBe(true);
    expect(matchesFilter(item(), "all")).toBe(true);
  });

  test("expiring soon: open and within 7 days", () => {
    const now = new Date("2026-11-10T12:00:00Z");
    expect(isExpiringSoon("open", "2026-11-15T12:00:00Z", now)).toBe(true);
    expect(isExpiringSoon("open", "2026-11-30T12:00:00Z", now)).toBe(false);
    expect(isExpiringSoon("submitted", "2026-11-12T12:00:00Z", now)).toBe(
      false
    );
    expect(isExpiringSoon("open", null, now)).toBe(false);
  });

  test("search ignores accents and case, every word must match", () => {
    expect(matchesSearch(item(), "ana")).toBe(true);
    expect(matchesSearch(item(), "MATEO garcía")).toBe(true);
    expect(matchesSearch(item(), "mateo lopez")).toBe(false);
    expect(matchesSearch(item(), "  ")).toBe(true);
  });

  test("only known filters from the address", () => {
    expect(isGalleryFilter("full-requested")).toBe(true);
    expect(isGalleryFilter("nada")).toBe(false);
  });
});
