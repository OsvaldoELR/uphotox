import { describe, expect, test } from "vitest";
import {
  agendaStatus,
  busyTimes,
  byPhotographer,
  type CalendarEntry,
  clashesAt,
  DEFAULT_HOURS,
  entriesOnDay,
  entryTimeText,
  forMember,
  freeSlots,
  gridHours,
  layoutDay,
  monthWeeks,
  rangeLabel,
  type SlotRules,
  sessionEntry,
  shiftDay,
  slotEnd,
  toBookingDates,
  toDay,
  toWeekHours,
  viewRange,
  weekStart,
} from "../lib/calendar";

const ZONE = "America/New_York";
const at = (local: string) => Date.parse(`${local}-05:00`);

const entry = (over: Partial<CalendarEntry> = {}): CalendarEntry => ({
  kind: "event",
  id: 1,
  title: "Reunión",
  start: at("2026-12-16T10:00:00"),
  end: at("2026-12-16T11:00:00"),
  allDay: false,
  memberId: null,
  boardId: null,
  ...over,
});

describe("views and ranges", () => {
  test("weeks start on Sunday", () => {
    expect(weekStart("2026-12-16")).toBe("2026-12-13");
    expect(weekStart("2026-12-13")).toBe("2026-12-13");
    expect(viewRange("semana", "2026-12-16")).toEqual({
      from: "2026-12-13",
      to: "2026-12-20",
    });
  });

  test("month grid covers whole weeks", () => {
    const weeks = monthWeeks("2026-12-16");
    expect(weeks[0]?.[0]).toBe("2026-11-29");
    expect(weeks.at(-1)?.at(-1)).toBe("2027-01-02");
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  test("‹ › move by the view's length; months go to the 1st", () => {
    expect(shiftDay("mes", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("mes", "2026-01-15", -1)).toBe("2025-12-01");
    expect(shiftDay("semana", "2026-12-16", -1)).toBe("2026-12-09");
    expect(shiftDay("dia", "2026-12-31", 1)).toBe("2027-01-01");
  });

  test("labels", () => {
    expect(rangeLabel("mes", "2026-12-16")).toBe("diciembre de 2026");
    expect(rangeLabel("semana", "2026-12-16")).toBe("13 – 19 dic 2026");
    expect(rangeLabel("semana", "2026-12-30")).toBe("27 dic – 2 ene 2027");
  });

  test("days from the address bar", () => {
    expect(toDay("2026-12-16")).toBe("2026-12-16");
    expect(toDay("2026-02-30")).toBeNull();
    expect(toDay("hoy")).toBeNull();
  });
});

describe("entries", () => {
  test("a session lasts its type's minutes; midnight = whole day", () => {
    const timed = sessionEntry(
      {
        id: 4,
        title: "Mateo",
        boardId: 2,
        assignedTo: null,
        minutes: 90,
        sessionAt: "2026-12-16T15:00:00Z",
      },
      ZONE
    );
    expect(timed.allDay).toBe(false);
    expect(timed.end - timed.start).toBe(90 * 60_000);
    expect(entryTimeText(timed, ZONE)).toBe("10:00 – 11:30");

    const dayOnly = sessionEntry(
      {
        id: 5,
        title: "Ana",
        boardId: 2,
        assignedTo: null,
        minutes: 60,
        sessionAt: "2026-12-16T05:00:00Z",
      },
      ZONE
    );
    expect(dayOnly.allDay).toBe(true);
    expect(entryTimeText(dayOnly, ZONE)).toBe("Todo el día");
  });

  test("a block over several days shows on each, whole days first", () => {
    const vacation = entry({
      kind: "block",
      id: 9,
      allDay: true,
      start: at("2026-12-24T00:00:00"),
      end: at("2026-12-27T00:00:00"),
    });
    const meeting = entry({
      id: 2,
      start: at("2026-12-25T09:00:00"),
      end: at("2026-12-25T10:00:00"),
    });
    expect(entriesOnDay([meeting, vacation], "2026-12-25", ZONE)).toEqual([
      vacation,
      meeting,
    ]);
    expect(entriesOnDay([vacation], "2026-12-27", ZONE)).toEqual([]);
    expect(entryTimeText(vacation, ZONE)).toBe("24 dic – 26 dic");
  });

  test("one person: theirs plus the studio's blocks", () => {
    const mine = entry({ id: 1, memberId: "u1" });
    const other = entry({ id: 2, memberId: "u2" });
    const closed = entry({ id: 3, kind: "block" });
    const studioEvent = entry({ id: 4 });
    expect(forMember([mine, other, closed, studioEvent], "u1")).toEqual([
      mine,
      closed,
    ]);
    expect(forMember([mine, other], null)).toHaveLength(2);
  });

  test("overlapping entries share the width", () => {
    const a = entry({ id: 1 });
    const b = entry({
      id: 2,
      start: at("2026-12-16T10:30:00"),
      end: at("2026-12-16T11:30:00"),
    });
    const c = entry({
      id: 3,
      start: at("2026-12-16T12:00:00"),
      end: at("2026-12-16T13:00:00"),
    });
    const placed = layoutDay([a, b, c], "2026-12-16", ZONE, 480, 1200);
    const byId = new Map(placed.map((item) => [item.entry.id, item]));
    expect(byId.get(1)).toMatchObject({ column: 0, columns: 2, top: 120 });
    expect(byId.get(2)).toMatchObject({ column: 1, columns: 2, height: 60 });
    expect(byId.get(3)).toMatchObject({ column: 0, columns: 1, top: 240 });
  });

  test("entries outside the grid are clipped to it", () => {
    const early = entry({
      start: at("2026-12-16T06:00:00"),
      end: at("2026-12-16T09:00:00"),
    });
    expect(layoutDay([early], "2026-12-16", ZONE, 480, 1200)[0]).toMatchObject({
      top: 0,
      height: 60,
    });
  });
});

describe("studio hours", () => {
  test("stored hours are cleaned, merged and sorted", () => {
    const hours = toWeekHours([
      [{ from: "25:00", to: "26:00" }],
      [
        { from: "13:00", to: "18:00" },
        { from: "09:00", to: "13:30" },
      ],
      [{ from: "18:00", to: "09:00" }],
      [],
      "x",
      [{ from: "09:00", to: "24:00" }],
      [],
    ]);
    expect(hours[0]).toEqual([]);
    expect(hours[1]).toEqual([{ from: "09:00", to: "18:00" }]);
    expect(hours[2]).toEqual([]);
    expect(hours[4]).toEqual([]);
    expect(hours[5]).toEqual([{ from: "09:00", to: "24:00" }]);
    expect(toWeekHours(null)).toBe(DEFAULT_HOURS);
  });

  test("the grid spans 8:00–20:00 at least, wider when open longer", () => {
    expect(gridHours(DEFAULT_HOURS)).toEqual({ from: 480, to: 1200 });
    expect(
      gridHours(DEFAULT_HOURS, [{ from: 6 * 60 + 30, to: 21 * 60 + 10 }])
    ).toEqual({ from: 360, to: 1320 });
  });
});

describe("free slots", () => {
  const rules: SlotRules = {
    hours: DEFAULT_HOURS,
    bufferMinutes: 15,
    capacity: 1,
    minNoticeHours: 24,
    maxDays: 30,
  };
  const now = at("2026-12-14T12:00:00");
  const slots = (busy: ReturnType<typeof busyTimes>, over = {}) =>
    freeSlots({
      busy,
      from: "2026-12-15",
      to: "2026-12-16",
      minutes: 60,
      now,
      rules: { ...rules, ...over },
      timeZone: ZONE,
    });
  const times = (result: ReturnType<typeof slots>) =>
    (result[0]?.starts ?? []).map((start) =>
      new Date(start).toISOString().slice(11, 16)
    );

  test("within the hours, after the notice, every 30 minutes", () => {
    // Tue 15 dec, 9:00–18:00 local (14:00–23:00 UTC); notice ends 12:00
    // local on the 15th, so the morning is gone.
    expect(times(slots([]))).toEqual([
      "17:00",
      "17:30",
      "18:00",
      "18:30",
      "19:00",
      "19:30",
      "20:00",
      "20:30",
      "21:00",
      "21:30",
      "22:00",
    ]);
  });

  test("a session keeps its buffer; capacity 2 lets one overlap", () => {
    const session = sessionEntry(
      {
        id: 1,
        title: "Mateo",
        boardId: 1,
        assignedTo: null,
        minutes: 60,
        sessionAt: "2026-12-15T19:00:00Z",
      },
      ZONE
    );
    const busy = busyTimes([session], 15);
    // 14:00–15:15 local is taken: 13:00 would end at 14:15 with its buffer.
    expect(times(slots(busy))).toEqual([
      "17:00",
      "17:30",
      "20:30",
      "21:00",
      "21:30",
      "22:00",
    ]);
    expect(times(slots(busy, { capacity: 2 }))).toHaveLength(11);
  });

  test("studio blocks close everything; a person's block does not", () => {
    const closed = entry({
      kind: "block",
      allDay: true,
      start: at("2026-12-15T00:00:00"),
      end: at("2026-12-16T00:00:00"),
    });
    const busyPerson = entry({ ...closed, memberId: "u1" });
    expect(slots(busyTimes([closed], 15), { capacity: 5 })).toEqual([]);
    expect(times(slots(busyTimes([busyPerson], 15)))).toHaveLength(11);
  });

  test("closed days and days past the limit have no slots", () => {
    const sunday = freeSlots({
      busy: [],
      from: "2026-12-20",
      to: "2026-12-21",
      minutes: 60,
      now,
      rules,
      timeZone: ZONE,
    });
    expect(sunday).toEqual([]);
    expect(slots([], { maxDays: 0 })).toEqual([]);
  });
});

describe("status", () => {
  test("Ajustes index line", () => {
    expect(agendaStatus(DEFAULT_HOURS, 60)).toBe(
      "Abierto 6 días · sesiones de 60 min"
    );
    expect(agendaStatus([[], [], [], [], [], [], []], 45)).toBe(
      "Cerrado todos los días · sesiones de 45 min"
    );
  });
});

describe("mini sessions", () => {
  const rules: SlotRules = {
    hours: DEFAULT_HOURS,
    bufferMinutes: 15,
    capacity: 1,
    minNoticeHours: 0,
    maxDays: 60,
  };
  const now = at("2026-12-14T12:00:00");
  const times = (starts: readonly number[] | undefined) =>
    (starts ?? []).map((start) => new Date(start).toISOString().slice(11, 16));

  test("stored dates are cleaned, sorted and deduplicated", () => {
    expect(
      toBookingDates([
        { day: "2026-12-21", from: "10:00", to: "12:00" },
        { day: "2026-12-20", from: "09:00", to: "10:00" },
        { day: "2026-12-20", from: "09:00", to: "10:00" },
        { day: "2026-02-30", from: "09:00", to: "10:00" },
        { day: "2026-12-22", from: "12:00", to: "11:00" },
      ])
    ).toEqual([
      { day: "2026-12-20", from: "09:00", to: "10:00" },
      { day: "2026-12-21", from: "10:00", to: "12:00" },
    ]);
    expect(toBookingDates([])).toBeNull();
    expect(toBookingDates("x")).toBeNull();
  });

  test("only on their dates (a Sunday too), back to back, no buffer", () => {
    const slots = freeSlots({
      busy: [],
      dates: [{ day: "2026-12-20", from: "10:00", to: "11:00" }],
      from: "2026-12-14",
      to: "2026-12-31",
      minutes: 20,
      now,
      rules,
      timeZone: ZONE,
    });
    expect(slots.map((group) => group.day)).toEqual(["2026-12-20"]);
    expect(times(slots[0]?.starts)).toEqual(["15:00", "15:20", "15:40"]);
  });

  test("a booked mini session keeps no buffer, so the next turn stays free", () => {
    const booked = {
      ...sessionEntry(
        {
          id: 7,
          title: "Mini Navidad",
          boardId: 1,
          assignedTo: null,
          minutes: 20,
          sessionAt: "2026-12-20T15:00:00Z",
        },
        ZONE
      ),
      bufferMinutes: 0,
    };
    const slots = freeSlots({
      busy: busyTimes([booked], 15),
      dates: [{ day: "2026-12-20", from: "10:00", to: "11:00" }],
      from: "2026-12-20",
      to: "2026-12-21",
      minutes: 20,
      now,
      rules,
      timeZone: ZONE,
    });
    expect(times(slots[0]?.starts)).toEqual(["15:20", "15:40"]);
  });

  test("the booked time ends after the session and its buffer", () => {
    expect(slotEnd(0, 60, 15)).toBe(75 * 60_000);
  });
});

describe("who does the session", () => {
  const at = (time: string) => Date.parse(`2027-01-07T${time}:00Z`);
  const entry = (over: Partial<Parameters<typeof clashesAt>[0][number]>) => ({
    allDay: false,
    boardId: 1,
    end: at("12:00"),
    id: 1,
    kind: "session" as const,
    memberId: "ana",
    start: at("11:00"),
    title: "Newborn de Leo",
    ...over,
  });

  test("only what overlaps; one after another is fine", () => {
    const list = [entry({})];
    expect(clashesAt(list, at("11:30"), at("12:30"))).toHaveLength(1);
    expect(clashesAt(list, at("12:00"), at("13:00"))).toEqual([]);
    expect(clashesAt(list, at("10:00"), at("11:00"))).toEqual([]);
  });

  test("blocks count, also the studio's; loose sessions and day-only do not", () => {
    const list = [
      entry({
        kind: "block",
        memberId: "eva",
        allDay: true,
        title: "Vacaciones",
      }),
      entry({ kind: "block", memberId: null, title: "Cerrado" }),
      entry({ kind: "event", memberId: null, title: "Reunión" }),
      entry({ memberId: null, title: "Sin nadie" }),
      entry({ allDay: true, title: "Solo el día" }),
    ];
    expect(
      clashesAt(list, at("11:00"), at("12:00")).map((clash) => clash.title)
    ).toEqual(["Vacaciones", "Cerrado"]);
  });

  test("photographers first", () => {
    const team = [
      { name: "Zoe", role: "assistant" },
      { name: "Lis", role: "owner" },
      { name: "Eva", role: "photographer" },
      { name: "Ana", role: "photographer" },
    ];
    expect(byPhotographer(team).map((member) => member.name)).toEqual([
      "Ana",
      "Eva",
      "Lis",
      "Zoe",
    ]);
  });
});
