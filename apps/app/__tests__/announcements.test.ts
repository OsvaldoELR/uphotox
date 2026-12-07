import { describe, expect, test } from "vitest";
import {
  type AnnouncementRow,
  announcementState,
  cleanLink,
  marqueeSeconds,
  trackedUrl,
  visibleAnnouncements,
} from "@/lib/announcements";

const now = new Date("2026-12-07T12:00:00Z");

const row = (overrides: Partial<AnnouncementRow> = {}): AnnouncementRow => ({
  id: 1,
  enabled: true,
  message: "Automatiza tu negocio con Upgradix",
  link_url: "https://upgradixagency.com",
  link_label: null,
  placements: ["gallery", "booking"],
  studio_ids: null,
  starts_at: null,
  ends_at: null,
  ...overrides,
});

describe("announcementState", () => {
  test("off, scheduled, live and ended", () => {
    expect(announcementState(row({ enabled: false }), now)).toBe("off");
    expect(
      announcementState(row({ starts_at: "2026-12-08T00:00:00Z" }), now)
    ).toBe("scheduled");
    expect(announcementState(row(), now)).toBe("live");
    expect(
      announcementState(row({ ends_at: "2026-12-07T11:59:00Z" }), now)
    ).toBe("ended");
  });
});

describe("visibleAnnouncements", () => {
  test("only live ones for this page and studio, newest first", () => {
    const rows = [
      row({ id: 1 }),
      row({ id: 2, placements: ["booking"] }),
      row({ id: 3, studio_ids: [99] }),
      row({ id: 4, studio_ids: [7, 99] }),
      row({ id: 5, enabled: false }),
      row({ id: 6, link_url: null, link_label: "Ver" }),
    ];
    const shown = visibleAnnouncements(rows, {
      now,
      placement: "gallery",
      studioId: 7,
    });
    expect(shown.map((item) => item.id)).toEqual([6, 4, 1]);
    expect(shown[0]).toEqual({
      id: 6,
      message: "Automatiza tu negocio con Upgradix",
      linkLabel: "Ver",
      href: null,
    });
    expect(shown[2]?.href).toBe("/a/1?p=gallery");
    expect(shown[2]?.linkLabel).toBe("Saber más");
  });

  test("never more than three", () => {
    const rows = [1, 2, 3, 4, 5].map((id) => row({ id }));
    expect(
      visibleAnnouncements(rows, { now, placement: "booking", studioId: 1 })
    ).toHaveLength(3);
  });
});

describe("links", () => {
  test("only https links with a host", () => {
    expect(cleanLink("upgradixagency.com")).toBe("https://upgradixagency.com/");
    expect(cleanLink(" https://upgradixagency.com/ia ")).toBe(
      "https://upgradixagency.com/ia"
    );
    expect(cleanLink("http://upgradixagency.com")).toBeNull();
    expect(cleanLink("javascript:alert(1)")).toBeNull();
    expect(cleanLink("localhost")).toBeNull();
    expect(cleanLink("")).toBeNull();
  });

  test("clicks carry UTM tags without losing the link's own", () => {
    expect(
      trackedUrl("https://upgradixagency.com/ia?ref=x", {
        id: 4,
        placement: "gallery",
      })
    ).toBe(
      "https://upgradixagency.com/ia?ref=x&utm_source=uphotox&utm_medium=gallery&utm_campaign=anuncio-4"
    );
    expect(
      trackedUrl("https://a.com/?utm_source=ig", { id: 1, placement: "x" })
    ).toBe(
      "https://a.com/?utm_source=ig&utm_medium=uphotox&utm_campaign=anuncio-1"
    );
  });

  test("the marquee is slower for longer text, within limits", () => {
    expect(marqueeSeconds("hola")).toBe(18);
    expect(marqueeSeconds("x".repeat(160))).toBe(45);
    expect(marqueeSeconds("x".repeat(1000))).toBe(60);
  });
});
