import { describe, expect, test } from "vitest";
import {
  DEFAULT_TIME_ZONE,
  dayKey,
  formatInZone,
  isDayOnly,
  isTimeZone,
  safeTimeZone,
  startOfDay,
  TIME_ZONES,
  toZonedInput,
  zonedTimeToIso,
} from "../lib/dates";
import { formatSessionDate, formatShortDate } from "../lib/session-date";

const MIAMI = "America/New_York";
const CLOCK = /\d{2}:\d{2}/;
const MADRID = "Europe/Madrid";
// 20:00 on 27 Nov in Miami = 01:00 on 28 Nov UTC.
const EVENING = "2026-11-28T01:00:00.000Z";

describe("formatting in the studio's zone", () => {
  test("the same instant reads as the studio's day and hour", () => {
    const text = formatInZone(EVENING, MIAMI, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    expect(text).toContain("27 nov");
    expect(text).toContain("20:00");
    expect(
      formatInZone(EVENING, "UTC", { day: "numeric", month: "short" })
    ).toBe("28 nov");
  });

  test("dayKey per zone", () => {
    expect(dayKey(EVENING, MIAMI)).toBe("2026-11-27");
    expect(dayKey(EVENING, "UTC")).toBe("2026-11-28");
    expect(dayKey(EVENING, MADRID)).toBe("2026-11-28");
  });

  test("midnight in the studio's zone is «day only»", () => {
    // 00:00 in Miami (EST) = 05:00 UTC.
    expect(isDayOnly("2026-11-27T05:00:00.000Z", MIAMI)).toBe(true);
    expect(isDayOnly("2026-11-27T05:00:00.000Z", "UTC")).toBe(false);
    // Summer (EDT): 00:00 = 04:00 UTC.
    expect(isDayOnly("2026-07-04T04:00:00.000Z", MIAMI)).toBe(true);
  });

  test("session dates", () => {
    expect(formatSessionDate(EVENING, MIAMI)).toContain("27 nov 2026");
    expect(formatSessionDate(EVENING, MIAMI)).toContain("20:00");
    // Day only: no time.
    expect(formatSessionDate("2026-11-27T05:00:00.000Z", MIAMI)).not.toMatch(
      /\d{2}:\d{2}/
    );
  });

  test("short dates show the year only when it is not this year (in the zone)", () => {
    // 23:30 on 31 Dec in Miami is already 2027 in UTC.
    const now = new Date("2027-01-01T04:30:00.000Z");
    expect(formatShortDate("2026-12-31T20:00:00.000-05:00", MIAMI, now)).toBe(
      "31 dic"
    );
    expect(formatShortDate("2027-03-01T15:00:00.000Z", MIAMI, now)).toBe(
      "1 mar 2027"
    );
  });
});

describe("the card's date field", () => {
  test("shows the studio's wall clock", () => {
    expect(toZonedInput(EVENING, MIAMI)).toBe("2026-11-27T20:00");
    expect(toZonedInput(EVENING, MADRID)).toBe("2026-11-28T02:00");
    expect(toZonedInput(null, MIAMI)).toBe("");
  });

  test("reads the studio's wall clock back to the same instant", () => {
    expect(zonedTimeToIso("2026-11-27T20:00", MIAMI)).toBe(EVENING);
    expect(zonedTimeToIso("2026-07-04T20:00", MIAMI)).toBe(
      "2026-07-05T00:00:00.000Z"
    );
    expect(zonedTimeToIso("2026-11-27T20:00", MADRID)).toBe(
      "2026-11-27T19:00:00.000Z"
    );
    expect(zonedTimeToIso("mañana", MIAMI)).toBeNull();
  });

  test("round trip across a whole year, every 7 hours", () => {
    for (
      let ms = Date.parse("2026-01-01T00:00:00Z");
      ms < Date.parse("2027-01-01T00:00:00Z");
      ms += 7 * 3_600_000
    ) {
      const iso = new Date(ms).toISOString();
      const back = zonedTimeToIso(toZonedInput(iso, MIAMI), MIAMI);
      // Ambiguous hour when clocks go back: either reading is the same wall time.
      expect(toZonedInput(back ?? "", MIAMI)).toBe(toZonedInput(iso, MIAMI));
    }
  });

  test("an hour that does not exist (clocks forward) lands one hour later", () => {
    // 8 Mar 2026, 02:30 does not exist in Miami → 03:30 EDT = 07:30 UTC.
    expect(zonedTimeToIso("2026-03-08T02:30", MIAMI)).toBe(
      "2026-03-08T07:30:00.000Z"
    );
  });

  test("start of the studio's day", () => {
    expect(new Date(startOfDay(EVENING, MIAMI)).toISOString()).toBe(
      "2026-11-27T05:00:00.000Z"
    );
    expect(new Date(startOfDay(EVENING, "UTC")).toISOString()).toBe(
      "2026-11-28T00:00:00.000Z"
    );
  });
});

describe("zones", () => {
  test("valid names", () => {
    expect(isTimeZone(MIAMI)).toBe(true);
    expect(isTimeZone("Marte/Base")).toBe(false);
    expect(isTimeZone("")).toBe(false);
    expect(TIME_ZONES.every((zone) => isTimeZone(zone.id))).toBe(true);
  });

  test("unknown or missing → the default", () => {
    expect(safeTimeZone(null)).toBe(DEFAULT_TIME_ZONE);
    expect(safeTimeZone("Marte/Base")).toBe(DEFAULT_TIME_ZONE);
    expect(safeTimeZone(MADRID)).toBe(MADRID);
  });
});
