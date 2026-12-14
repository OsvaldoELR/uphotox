import { describe, expect, test } from "vitest";
import {
  buildCalendar,
  escapeText,
  feedLinks,
  foldLine,
  utcStamp,
} from "../lib/ical";

describe("ical", () => {
  test("text is escaped", () => {
    expect(escapeText("Ana; Teo, y\nbebé \\ ok")).toBe(
      "Ana\\; Teo\\, y\\nbebé \\\\ ok"
    );
  });

  test("no line break or control character survives (no injected fields)", () => {
    const escaped = escapeText(
      "Ana\rEND:VEVENT\r\nBEGIN:VEVENT\nSUMMARY:x\u0000\u000b\u007f"
    );
    expect(escaped).toBe("Ana\\nEND:VEVENT\\nBEGIN:VEVENT\\nSUMMARY:x");
    expect([...escaped].some((char) => char.charCodeAt(0) < 32)).toBe(false);
  });

  test("long lines fold at 75 octets without splitting characters", () => {
    const folded = foldLine(`SUMMARY:${"ñ".repeat(60)}`);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(lines.slice(1).every((line) => line.startsWith(" "))).toBe(true);
    expect(lines.map((line, i) => (i ? line.slice(1) : line)).join("")).toBe(
      `SUMMARY:${"ñ".repeat(60)}`
    );
  });

  test("UTC stamps", () => {
    expect(utcStamp(Date.parse("2026-12-16T15:00:00.000Z"))).toBe(
      "20261216T150000Z"
    );
  });

  test("timed and whole-day events", () => {
    const text = buildCalendar({
      name: "Uphotox · Estudio Luz",
      now: Date.parse("2026-12-14T12:00:00Z"),
      timeZone: "America/New_York",
      events: [
        {
          uid: "card-4@uphotox.com",
          summary: "Mateo · Smash Cake",
          start: Date.parse("2026-12-16T15:00:00Z"),
          end: Date.parse("2026-12-16T16:00:00Z"),
          allDay: false,
          url: "https://app.uphotox.com/tableros/2?tarjeta=4",
        },
        {
          uid: "event-9@uphotox.com",
          summary: "Cerrado",
          start: 0,
          end: 0,
          allDay: true,
          startDay: "2026-12-24",
          endDay: "2026-12-27",
        },
      ],
    });
    expect(text).toContain("X-WR-CALNAME:Uphotox · Estudio Luz\r\n");
    expect(text).toContain("DTSTART:20261216T150000Z\r\n");
    expect(text).toContain("DTSTART;VALUE=DATE:20261224\r\n");
    expect(text).toContain("DTEND;VALUE=DATE:20261227\r\n");
    expect(text).toContain("SUMMARY:Mateo · Smash Cake\r\n");
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  test("subscribe links", () => {
    const links = feedLinks("https://app.uphotox.com/api/agenda/abc.ics");
    expect(links.webcal).toBe("webcal://app.uphotox.com/api/agenda/abc.ics");
    expect(links.google).toBe(
      "https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fapp.uphotox.com%2Fapi%2Fagenda%2Fabc.ics"
    );
  });
});
