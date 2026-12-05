import { describe, expect, test } from "vitest";
import {
  ageLabel,
  cleanTag,
  clientStatus,
  compareTasks,
  estimatedValue,
  nextMilestone,
  sameTag,
  tagCatalog,
  taskBucket,
  upcomingMilestones,
} from "../lib/crm";

const NOW = Date.parse("2026-12-04T15:00:00Z");
const ZONE = "America/New_York";

describe("client status", () => {
  test("lead until a session has been held", () => {
    expect(clientStatus([], NOW)).toBe("lead");
    expect(clientStatus([null], NOW)).toBe("lead");
    expect(clientStatus(["2026-12-20T15:00:00Z"], NOW)).toBe("lead");
  });

  test("client after one, repeat after two", () => {
    expect(clientStatus(["2026-11-01T15:00:00Z"], NOW)).toBe("client");
    expect(
      clientStatus(["2026-11-01T15:00:00Z", "2026-06-01T15:00:00Z"], NOW)
    ).toBe("repeat");
  });

  test("inactive a year after the last one, unless something is booked", () => {
    expect(clientStatus(["2025-11-01T15:00:00Z"], NOW)).toBe("inactive");
    expect(
      clientStatus(["2025-11-01T15:00:00Z", "2027-01-10T15:00:00Z"], NOW)
    ).toBe("client");
  });
});

describe("ages", () => {
  test("days, months up to two years, then years", () => {
    expect(ageLabel("2026-12-04", "2026-12-04")).toBe("Nació hoy");
    expect(ageLabel("2026-12-03", "2026-12-04")).toBe("1 día");
    expect(ageLabel("2026-11-20", "2026-12-04")).toBe("14 días");
    expect(ageLabel("2026-11-04", "2026-12-04")).toBe("1 mes");
    expect(ageLabel("2026-08-05", "2026-12-04")).toBe("3 meses");
    expect(ageLabel("2025-06-04", "2026-12-04")).toBe("18 meses");
    expect(ageLabel("2023-12-05", "2026-12-04")).toBe("2 años");
    expect(ageLabel("1990-01-01", "2026-12-04")).toBe("36 años");
  });

  test("not born yet, or unreadable", () => {
    expect(ageLabel("2027-01-10", "2026-12-04")).toBe("Por nacer");
    expect(ageLabel("2026-02-30", "2026-12-04")).toBeNull();
    expect(ageLabel("ayer", "2026-12-04")).toBeNull();
  });
});

describe("milestones", () => {
  test("babies: 3, 6, 9 months and the first birthday", () => {
    expect(nextMilestone("2026-10-15", "2026-12-04")).toEqual({
      date: "2027-01-15",
      inDays: 42,
      label: "3 meses",
    });
    expect(nextMilestone("2026-06-04", "2026-12-04")).toEqual({
      date: "2026-12-04",
      inDays: 0,
      label: "6 meses",
    });
    expect(nextMilestone("2026-02-10", "2026-12-04")?.label).toBe("1 año");
  });

  test("after the first birthday, every birthday", () => {
    expect(nextMilestone("2020-12-20", "2026-12-04")).toEqual({
      date: "2026-12-20",
      inDays: 16,
      label: "6 años",
    });
    expect(nextMilestone("2020-01-02", "2026-12-04")?.date).toBe("2027-01-02");
  });

  test("the 31st and 29 February fall on the month's last day", () => {
    // 3 months fell on 30 Nov (already gone); 6 months on 28 Feb.
    expect(nextMilestone("2026-08-31", "2026-12-04")?.date).toBe("2027-02-28");
    expect(nextMilestone("2024-02-29", "2026-12-04")?.date).toBe("2027-02-28");
  });

  test("nothing before birth", () => {
    expect(nextMilestone("2027-03-01", "2026-12-04")).toBeNull();
  });

  test("upcoming within a window, soonest first", () => {
    const people = [
      { name: "Lucía", birthDate: "2020-12-20" },
      { name: "Teo", birthDate: "2026-06-04" },
      { name: "Sin fecha", birthDate: null },
      { name: "Lejos", birthDate: "2020-05-01" },
    ];
    expect(
      upcomingMilestones(people, "2026-12-04", 30).map(
        (entry) => entry.person.name
      )
    ).toEqual(["Teo", "Lucía"]);
  });
});

describe("tags", () => {
  test("cleaned, case-insensitive", () => {
    expect(cleanTag("  newborn   2026 ")).toBe("newborn 2026");
    expect(cleanTag("   ")).toBeNull();
    expect(cleanTag("x".repeat(41))).toBeNull();
    expect(sameTag("VIP", "vip")).toBe(true);
  });

  test("catalog: one spelling each, most used first", () => {
    expect(tagCatalog(["VIP", "vip", "VIP", "Boda", "Amigos", "boda"])).toEqual(
      [
        { name: "VIP", count: 3 },
        { name: "Boda", count: 2 },
        { name: "Amigos", count: 1 },
      ]
    );
  });
});

describe("tasks", () => {
  // 15:00 UTC = 10:00 in New York on 4 Dec.
  test("bucket by day in the studio's zone", () => {
    const at = (dueAt: string | null, doneAt: string | null = null) =>
      taskBucket({ dueAt, doneAt }, NOW, ZONE);

    expect(at("2026-12-03T23:00:00Z")).toBe("overdue");
    // 4 Dec 02:00 UTC is still 3 Dec in New York.
    expect(at("2026-12-04T02:00:00Z")).toBe("overdue");
    expect(at("2026-12-04T05:00:00Z")).toBe("today");
    expect(at("2026-12-05T04:59:00Z")).toBe("today");
    expect(at("2026-12-05T05:00:00Z")).toBe("upcoming");
    expect(at(null)).toBe("someday");
    expect(at("2026-12-01T05:00:00Z", "2026-12-02T10:00:00Z")).toBe("done");
  });

  test("open by due date, undated after, done last", () => {
    const tasks = [
      { id: 1, dueAt: null, doneAt: null },
      { id: 2, dueAt: "2026-12-10T10:00:00Z", doneAt: null },
      { id: 3, dueAt: "2026-12-01T10:00:00Z", doneAt: "2026-12-02T10:00:00Z" },
      { id: 4, dueAt: "2026-12-05T10:00:00Z", doneAt: null },
      { id: 5, dueAt: null, doneAt: "2026-12-03T10:00:00Z" },
    ];
    expect([...tasks].sort(compareTasks).map((task) => task.id)).toEqual([
      4, 2, 1, 5, 3,
    ]);
  });
});

test("estimated value: packages plus extras", () => {
  expect(
    estimatedValue([
      { packagePrice: 350, extraPrices: [50, 25] },
      { packagePrice: null, extraPrices: [40] },
      { packagePrice: 200, extraPrices: [] },
    ])
  ).toBe(665);
});
