/**
 * @vitest-environment node
 */
import { describe, expect, test } from "vitest";
import {
  durationMs,
  MAX_IMPORT_EVENTS,
  mergeResults,
  parseIcs,
  plainText,
  skippedText,
  unescapeText,
} from "../lib/ics-import";
import { isZip, unzipTexts } from "../lib/zip";

const ZONE = "America/New_York";
// Tuesday 15 Dec 2026, 07:00 in New York.
const NOW = Date.parse("2026-12-15T12:00:00Z");

const calendar = (body: string, head = "X-WR-CALNAME:Estudio") =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Google Inc//Google Calendar 70.9054//EN",
    head,
    body.trim(),
    "END:VCALENDAR",
  ].join("\r\n");

const event = (...lines: string[]) =>
  ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");

const parse = (body: string, head?: string) =>
  parseIcs(calendar(body, head), {
    fileName: "archivo.ics",
    now: NOW,
    timeZone: ZONE,
  });

const iso = (ms: number) => new Date(ms).toISOString();

describe("single events", () => {
  test("a timed event in UTC, with its text", () => {
    const { events } = parse(
      event(
        "UID:abc123@google.com",
        "DTSTART:20261218T150000Z",
        "DTEND:20261218T163000Z",
        "SUMMARY:Sesión Smash Cake\\, Mateo",
        "LOCATION:Estudio\\, Miami",
        "DESCRIPTION:Mamá: Ana<br>Tel: 786<br/><b>Pagado</b> &amp; listo"
      )
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      allDay: false,
      calendar: "Estudio",
      free: false,
      repeats: false,
      startDay: "2026-12-18",
      title: "Sesión Smash Cake, Mateo",
      uid: "abc123@google.com",
    });
    expect(iso(events[0]?.start ?? 0)).toBe("2026-12-18T15:00:00.000Z");
    expect(iso(events[0]?.end ?? 0)).toBe("2026-12-18T16:30:00.000Z");
    expect(events[0]?.notes).toBe(
      "Lugar: Estudio, Miami\n\nMamá: Ana\nTel: 786\nPagado & listo"
    );
  });

  test("a wall clock in its own zone, and floating times in the calendar's", () => {
    const { events } = parse(
      [
        event(
          "UID:chicago",
          "DTSTART;TZID=America/Chicago:20261218T100000",
          "DTEND;TZID=America/Chicago:20261218T110000",
          "SUMMARY:Chicago"
        ),
        event(
          "UID:floating",
          "DTSTART:20261218T100000",
          "DTEND:20261218T110000",
          "SUMMARY:Sin zona"
        ),
        event(
          "UID:outlook",
          'DTSTART;TZID="Pacific Standard Time":20261218T100000',
          'DTEND;TZID="Pacific Standard Time":20261218T110000',
          "SUMMARY:Outlook"
        ),
      ].join("\r\n"),
      "X-WR-CALNAME:Estudio\r\nX-WR-TIMEZONE:Europe/Madrid"
    );
    const byTitle = Object.fromEntries(
      events.map((entry) => [entry.title, iso(entry.start)])
    );
    expect(byTitle.Chicago).toBe("2026-12-18T16:00:00.000Z");
    expect(byTitle["Sin zona"]).toBe("2026-12-18T09:00:00.000Z");
    expect(byTitle.Outlook).toBe("2026-12-18T18:00:00.000Z");
  });

  test("whole days, in the studio's zone, end exclusive", () => {
    const { events } = parse(
      event(
        "UID:vacaciones",
        "DTSTART;VALUE=DATE:20261224",
        "DTEND;VALUE=DATE:20261227",
        "SUMMARY:Vacaciones"
      )
    );
    expect(events[0]).toMatchObject({
      allDay: true,
      startDay: "2026-12-24",
      endDay: "2026-12-27",
    });
    expect(iso(events[0]?.start ?? 0)).toBe("2026-12-24T05:00:00.000Z");
    expect(iso(events[0]?.end ?? 0)).toBe("2026-12-27T05:00:00.000Z");
  });

  test("without an end: one day, or an hour; DURATION counts", () => {
    const { events } = parse(
      [
        event("UID:a", "DTSTART;VALUE=DATE:20261220", "SUMMARY:Día"),
        event("UID:b", "DTSTART:20261220T150000Z", "SUMMARY:Instante"),
        event(
          "UID:c",
          "DTSTART:20261220T150000Z",
          "DURATION:PT2H30M",
          "SUMMARY:Duración"
        ),
      ].join("\r\n")
    );
    const length = (title: string) => {
      const found = events.find((entry) => entry.title === title);
      return (found?.end ?? 0) - (found?.start ?? 0);
    };
    expect(events.find((entry) => entry.title === "Día")?.endDay).toBe(
      "2026-12-21"
    );
    expect(length("Instante")).toBe(3_600_000);
    expect(length("Duración")).toBe(9_000_000);
  });

  test("skips past, cancelled and Uphotox's own; marks free ones", () => {
    const result = parse(
      [
        event("UID:past", "DTSTART:20261201T150000Z", "DTEND:20261201T160000Z"),
        event(
          "UID:cancel",
          "STATUS:CANCELLED",
          "DTSTART:20261220T150000Z",
          "DTEND:20261220T160000Z"
        ),
        event(
          "UID:card-12@uphotox.com",
          "DTSTART:20261220T150000Z",
          "DTEND:20261220T160000Z"
        ),
        event(
          "UID:free",
          "TRANSP:TRANSPARENT",
          "DTSTART:20261220T150000Z",
          "DTEND:20261220T160000Z"
        ),
      ].join("\r\n")
    );
    expect(result.events.map((entry) => entry.uid)).toEqual(["free"]);
    expect(result.events[0]?.free).toBe(true);
    expect(result.events[0]?.title).toBe("Ocupado");
    expect(result.skipped).toMatchObject({ past: 1, cancelled: 1, uphotox: 1 });
  });

  test("folded lines, and an alarm's text does not replace the event's", () => {
    const content = calendar(
      [
        "BEGIN:VEVENT",
        "UID:fold",
        "DTSTART:20261220T150000Z",
        "DTEND:20261220T160000Z",
        "SUMMARY:Sesión de fotos de la familia Rodríguez en el parque con su per",
        " ro",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Recordatorio",
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n")
    );
    const { events } = parseIcs(content, {
      fileName: "x.ics",
      now: NOW,
      timeZone: ZONE,
    });
    expect(events[0]?.title).toBe(
      "Sesión de fotos de la familia Rodríguez en el parque con su perro"
    );
    expect(events[0]?.notes).toBeNull();
  });

  test("the file name when the calendar has none", () => {
    const { events } = parseIcs(
      calendar(
        event("UID:x", "DTSTART:20261220T150000Z", "DTEND:20261220T160000Z"),
        "X-OTHER:1"
      ),
      { fileName: "Personal.ics", now: NOW, timeZone: ZONE }
    );
    expect(events[0]?.calendar).toBe("Personal.ics");
  });
});

describe("repeating events", () => {
  test("weekly on some days, with an exception and a moved occurrence", () => {
    const { events } = parse(
      [
        event(
          "UID:clase",
          "DTSTART;TZID=America/New_York:20261216T180000",
          "DTEND;TZID=America/New_York:20261216T190000",
          "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=5",
          "EXDATE;TZID=America/New_York:20261221T180000",
          "SUMMARY:Clase"
        ),
        event(
          "UID:clase",
          "RECURRENCE-ID;TZID=America/New_York:20261223T180000",
          "DTSTART;TZID=America/New_York:20261223T200000",
          "DTEND;TZID=America/New_York:20261223T210000",
          "SUMMARY:Clase (movida)"
        ),
      ].join("\r\n")
    );
    // Wed 16, Mon 21 (removed), Wed 23 (moved to 20:00), Mon 28, Wed 30.
    expect(events.map((entry) => `${entry.startDay} ${entry.title}`)).toEqual([
      "2026-12-16 Clase",
      "2026-12-23 Clase (movida)",
      "2026-12-28 Clase",
      "2026-12-30 Clase",
    ]);
    const moved = events[1];
    expect(iso(moved?.start ?? 0)).toBe("2026-12-24T01:00:00.000Z");
    expect(moved?.uid).toBe("clase#2026-12-23T23:00:00.000Z");
    expect(events[0]?.uid).toBe("clase#2026-12-16T23:00:00.000Z");
    expect(events.every((entry) => entry.repeats)).toBe(true);
  });

  test("keeps the wall clock across a daylight-saving change", () => {
    const { events } = parse(
      event(
        "UID:dst",
        "DTSTART;TZID=America/New_York:20270301T100000",
        "DTEND;TZID=America/New_York:20270301T110000",
        "RRULE:FREQ=WEEKLY;UNTIL=20270320T000000Z",
        "SUMMARY:Lunes"
      )
    );
    expect(events.map((entry) => iso(entry.start))).toEqual([
      "2027-03-01T15:00:00.000Z",
      // Clocks change on Sunday 14 March 2027 in the US.
      "2027-03-08T15:00:00.000Z",
      "2027-03-15T14:00:00.000Z",
    ]);
  });

  test("monthly «second Monday» and «last Friday»; past ones dropped", () => {
    const { events } = parse(
      [
        event(
          "UID:junta",
          "DTSTART:20261012T140000Z",
          "DTEND:20261012T150000Z",
          "RRULE:FREQ=MONTHLY;BYDAY=2MO;COUNT=5",
          "SUMMARY:Junta"
        ),
        event(
          "UID:cierre",
          "DTSTART;VALUE=DATE:20261225",
          "RRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=3",
          "SUMMARY:Cierre"
        ),
      ].join("\r\n")
    );
    expect(
      events.filter((e) => e.title === "Junta").map((e) => e.startDay)
    ).toEqual(["2027-01-11", "2027-02-08"]);
    expect(
      events.filter((e) => e.title === "Cierre").map((e) => e.startDay)
    ).toEqual(["2026-12-25", "2027-01-29", "2027-02-26"]);
  });

  test("yearly birthdays: only up to a year ahead; monthly on the 31st skips short months", () => {
    const { events } = parse(
      [
        event(
          "UID:cumple",
          "DTSTART;VALUE=DATE:20150320",
          "DTEND;VALUE=DATE:20150321",
          "RRULE:FREQ=YEARLY",
          "SUMMARY:Cumple"
        ),
        event(
          "UID:pago",
          "DTSTART;VALUE=DATE:20261231",
          "RRULE:FREQ=MONTHLY;COUNT=4",
          "SUMMARY:Pago"
        ),
      ].join("\r\n")
    );
    expect(
      events.filter((e) => e.title === "Cumple").map((e) => e.startDay)
    ).toEqual(["2027-03-20"]);
    expect(
      events.filter((e) => e.title === "Pago").map((e) => e.startDay)
      // Months without a 31st do not count (RFC 5545).
    ).toEqual(["2026-12-31", "2027-01-31", "2027-03-31", "2027-05-31"]);
  });

  test("daily on weekdays, from years ago", () => {
    const { events } = parse(
      event(
        "UID:diario",
        "DTSTART;TZID=America/New_York:20100104T120000",
        "DTEND;TZID=America/New_York:20100104T130000",
        "RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20261222T235959Z",
        "SUMMARY:Almuerzo"
      )
    );
    expect(events.map((entry) => entry.startDay)).toEqual([
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-21",
      "2026-12-22",
    ]);
  });

  test("rules it does not follow are counted, not guessed", () => {
    const result = parse(
      event(
        "UID:raro",
        "DTSTART:20261220T150000Z",
        "DTEND:20261220T160000Z",
        "RRULE:FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=-1",
        "SUMMARY:Raro"
      )
    );
    expect(result.events).toEqual([]);
    expect(result.skipped.unsupported).toBe(1);
  });
});

describe("merging and limits", () => {
  test("the same UID in two calendars counts once; capped", () => {
    const one = parse(
      event("UID:same", "DTSTART:20261220T150000Z", "DTEND:20261220T160000Z")
    );
    const many = parse(
      event(
        "UID:many",
        "DTSTART;VALUE=DATE:20261216",
        "RRULE:FREQ=DAILY",
        "SUMMARY:Diario"
      )
    );
    const merged = mergeResults([one, one, many]);
    expect(merged.events.filter((e) => e.uid === "same")).toHaveLength(1);
    expect(merged.events.length).toBeLessThanOrEqual(MAX_IMPORT_EVENTS);
    expect(merged.events[0]?.start).toBeLessThanOrEqual(
      merged.events[1]?.start ?? 0
    );
  });

  test("skipped text", () => {
    expect(
      skippedText({
        cancelled: 1,
        limit: 0,
        past: 3,
        unsupported: 0,
        uphotox: 2,
      })
    ).toBe("3 ya pasados · 1 cancelado · 2 de Uphotox");
    expect(
      skippedText({
        cancelled: 0,
        limit: 0,
        past: 0,
        unsupported: 0,
        uphotox: 0,
      })
    ).toBe("");
  });
});

describe("helpers", () => {
  test("text and durations", () => {
    expect(unescapeText("a\\, b\\; c\\nd\\\\e")).toBe("a, b; c\nd\\e");
    expect(plainText("<p>Hola&nbsp;Ana</p><p>Adiós</p>")).toBe(
      "Hola Ana\nAdiós"
    );
    expect(durationMs("P1DT2H")).toBe(93_600_000);
    expect(durationMs("PT45M")).toBe(2_700_000);
    expect(durationMs("P1W")).toBe(604_800_000);
    expect(durationMs("nada")).toBeNull();
  });
});

// --- Zip -----------------------------------------------------------------------------

const deflate = async (text: string) => {
  const stream = new Blob([text])
    .stream()
    .pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** A minimal zip: entries stored (0) or deflated (8). */
const makeZip = async (
  files: { name: string; text: string; deflated: boolean }[]
) => {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const raw = encoder.encode(file.text);
    const data = file.deflated ? await deflate(file.text) : raw;
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04_03_4b_50, true);
    lv.setUint16(8, file.deflated ? 8 : 0, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02_01_4b_50, true);
    cv.setUint16(10, file.deflated ? 8 : 0, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);

    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }

  const directorySize = centrals.reduce((sum, c) => sum + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06_05_4b_50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, directorySize, true);
  ev.setUint32(16, offset, true);

  const all = [...locals, ...centrals, end];
  const zip = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of all) {
    zip.set(part, at);
    at += part.length;
  }
  return zip;
};

describe("zip", () => {
  test("reads the .ics files of a Google export, stored or deflated", async () => {
    const ics = calendar(
      event("UID:z", "DTSTART:20261220T150000Z", "DTEND:20261220T160000Z")
    );
    const zip = await makeZip([
      {
        name: "Estudio_abc@group.calendar.google.com.ics",
        text: ics,
        deflated: true,
      },
      { name: "Personal.ics", text: ics, deflated: false },
      { name: "leeme.txt", text: "hola", deflated: false },
    ]);
    expect(isZip(zip)).toBe(true);
    expect(isZip(new TextEncoder().encode(ics))).toBe(false);
    const files = await unzipTexts(zip, (name) => name.endsWith(".ics"));
    expect(files.map((file) => file.name)).toEqual([
      "Estudio_abc@group.calendar.google.com.ics",
      "Personal.ics",
    ]);
    expect(files[0]?.text).toBe(ics);
    expect(files[1]?.text).toBe(ics);
  });

  test("a broken zip throws", async () => {
    await expect(
      unzipTexts(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]), () => true)
    ).rejects.toThrow();
  });
});
