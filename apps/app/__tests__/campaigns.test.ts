import { describe, expect, test } from "vitest";
import {
  addDays,
  type CampaignClient,
  canReceive,
  describeTrigger,
  EMPTY_AUDIENCE,
  fillTemplate,
  firstChild,
  firstName,
  matchesAudience,
  occurrences,
  toAudience,
  toTrigger,
} from "../lib/campaigns";
import { upcomingMilestones } from "../lib/crm";

const ZONE = "America/New_York";
const NOW = Date.parse("2026-12-04T15:00:00Z");

const client = (over: Partial<CampaignClient> = {}): CampaignClient => ({
  id: 1,
  fullName: "Ana María Pérez",
  email: "ana@example.com",
  unsubscribed: false,
  tags: ["VIP"],
  people: [],
  cards: [],
  ...over,
});

const card = (over: Partial<CampaignClient["cards"][number]> = {}) => ({
  id: 10,
  title: "Newborn de Teo",
  stageId: 5,
  sessionTypeId: 2,
  sessionAt: "2026-06-01T15:00:00Z",
  stageEnteredAt: "2026-12-01T15:00:00Z",
  ...over,
});

describe("audience", () => {
  test("stored values are cleaned", () => {
    expect(
      toAudience({
        stageIds: [1, "2", 3.5],
        tags: ["VIP", 4],
        statuses: ["lead", "boss"],
        family: "aliens",
      })
    ).toEqual({
      stageIds: [1],
      tags: ["VIP"],
      statuses: ["lead"],
      sessionTypeIds: [],
      family: "any",
    });
    expect(toAudience(null)).toEqual(EMPTY_AUDIENCE);
  });

  test("empty audience = everyone", () => {
    expect(matchesAudience(client(), EMPTY_AUDIENCE, NOW)).toBe(true);
  });

  test("each group must match; values inside a group are alternatives", () => {
    const ana = client({ cards: [card()] });
    const audience = { ...EMPTY_AUDIENCE, stageIds: [5, 6], tags: ["vip"] };
    expect(matchesAudience(ana, audience, NOW)).toBe(true);
    expect(matchesAudience(ana, { ...audience, stageIds: [7] }, NOW)).toBe(
      false
    );
    expect(matchesAudience(ana, { ...audience, tags: ["boda"] }, NOW)).toBe(
      false
    );
    expect(
      matchesAudience(ana, { ...EMPTY_AUDIENCE, sessionTypeIds: [2] }, NOW)
    ).toBe(true);
    expect(
      matchesAudience(ana, { ...EMPTY_AUDIENCE, statuses: ["client"] }, NOW)
    ).toBe(true);
    expect(
      matchesAudience(ana, { ...EMPTY_AUDIENCE, statuses: ["lead"] }, NOW)
    ).toBe(false);
  });

  test("family: with children or expecting", () => {
    const expecting = client({
      people: [
        { id: 1, name: "Bebé", relation: "expected", birthDate: "2027-01-10" },
      ],
    });
    expect(
      matchesAudience(
        expecting,
        { ...EMPTY_AUDIENCE, family: "expecting" },
        NOW
      )
    ).toBe(true);
    expect(
      matchesAudience(expecting, { ...EMPTY_AUDIENCE, family: "children" }, NOW)
    ).toBe(false);
  });

  test("no email or unsubscribed: never", () => {
    expect(canReceive(client())).toBe(true);
    expect(canReceive(client({ email: null }))).toBe(false);
    expect(canReceive(client({ unsubscribed: true }))).toBe(false);
  });
});

describe("triggers", () => {
  test("stored triggers are cleaned or refused", () => {
    expect(
      toTrigger({ type: "milestone", daysBefore: 400, which: "x" })
    ).toEqual({ type: "milestone", daysBefore: 90, which: "all" });
    expect(toTrigger({ type: "due", days: -30 })).toEqual({
      type: "due",
      days: -30,
    });
    expect(toTrigger({ type: "stage", stageId: 0, daysAfter: 7 })).toBeNull();
    expect(toTrigger({ type: "nope" })).toBeNull();
  });

  const teo = client({
    people: [
      { id: 7, name: "Teo", relation: "child", birthDate: "2026-06-10" },
    ],
  });
  const milestone = {
    type: "milestone",
    daysBefore: 7,
    which: "all",
  } as const;

  test("milestone: a week before the 6 months, once, with catch-up", () => {
    expect(occurrences(milestone, teo, "2026-12-03", ZONE)).toEqual([
      { key: "m:7:2026-12-10", vars: { hijo: "Teo", edad: "6 meses" } },
    ]);
    // The daily job missed two days: still sent (same key, so only once).
    expect(occurrences(milestone, teo, "2026-12-05", ZONE)[0]?.key).toBe(
      "m:7:2026-12-10"
    );
    expect(occurrences(milestone, teo, "2026-12-06", ZONE)).toEqual([]);
    expect(occurrences(milestone, teo, "2026-12-02", ZONE)).toEqual([]);
  });

  test("milestone sets: months only or birthdays only", () => {
    expect(
      occurrences({ ...milestone, which: "birthdays" }, teo, "2026-12-03", ZONE)
    ).toEqual([]);
    const lucia = client({
      people: [
        { id: 8, name: "Lucía", relation: "child", birthDate: "2020-12-20" },
      ],
    });
    expect(
      occurrences(
        { ...milestone, which: "birthdays" },
        lucia,
        "2026-12-13",
        ZONE
      )
    ).toEqual([
      { key: "m:8:2026-12-20", vars: { hijo: "Lucía", edad: "6 años" } },
    ]);
    expect(
      occurrences({ ...milestone, which: "months" }, lucia, "2026-12-13", ZONE)
    ).toEqual([]);
  });

  test("milestone ignores babies on the way and partners", () => {
    const family = client({
      people: [
        { id: 1, name: "Jorge", relation: "partner", birthDate: "1990-12-10" },
        { id: 2, name: "Bebé", relation: "expected", birthDate: "2026-12-10" },
      ],
    });
    expect(occurrences(milestone, family, "2026-12-03", ZONE)).toEqual([]);
  });

  test("due date: 30 days before", () => {
    const mom = client({
      people: [
        { id: 3, name: "Bebé", relation: "expected", birthDate: "2027-01-10" },
      ],
    });
    const due = { type: "due", days: -30 } as const;
    expect(occurrences(due, mom, "2026-12-11", ZONE)).toEqual([
      { key: "d:3:2027-01-10", vars: { hijo: "Bebé" } },
    ]);
    expect(occurrences(due, mom, "2026-12-10", ZONE)).toEqual([]);
  });

  test("stage: days after entering, in the studio's zone", () => {
    const delivered = client({
      cards: [card({ stageEnteredAt: "2026-12-02T03:00:00Z" })],
    });
    const stage = { type: "stage", stageId: 5, daysAfter: 7 } as const;
    // 2 Dec 03:00 UTC is 1 Dec in New York → fires on 8 Dec.
    expect(occurrences(stage, delivered, "2026-12-08", ZONE)).toEqual([
      {
        key: "s:10:2026-12-01",
        cardId: 10,
        vars: { sesion: "Newborn de Teo" },
      },
    ]);
    expect(
      occurrences({ ...stage, stageId: 6 }, delivered, "2026-12-08", ZONE)
    ).toEqual([]);
  });

  test("described in Spanish", () => {
    const stageName = () => "Entregado";
    expect(describeTrigger(milestone, stageName)).toBe(
      "7 días antes · 3, 6, 9 meses y cada cumpleaños"
    );
    expect(describeTrigger({ type: "due", days: -30 }, stageName)).toBe(
      "30 días antes de la fecha prevista de parto"
    );
    expect(
      describeTrigger({ type: "stage", stageId: 5, daysAfter: 1 }, stageName)
    ).toBe("1 día después de entrar en «Entregado»");
  });
});

describe("merge fields", () => {
  test("filled, missing ones vanish without leaving gaps", () => {
    expect(
      fillTemplate("Hola {nombre}, ¡{hijo} cumple {edad}!", {
        nombre: "Ana",
        hijo: "Teo",
        edad: "6 meses",
      })
    ).toBe("Hola Ana, ¡Teo cumple 6 meses!");
    expect(
      fillTemplate("Hola {nombre} {hijo}, ¿qué tal?", { nombre: "Ana" })
    ).toBe("Hola Ana, ¿qué tal?");
  });

  test("names", () => {
    expect(firstName("  Ana María Pérez ")).toBe("Ana");
    expect(
      firstChild(
        client({
          people: [
            { id: 1, name: "Jorge", relation: "partner", birthDate: null },
            { id: 2, name: "Teo", relation: "child", birthDate: null },
          ],
        })
      )
    ).toBe("Teo");
  });

  test("addDays crosses months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});

test("upcoming dates include due dates", () => {
  const people = [
    { name: "Bebé", relation: "expected", birthDate: "2026-12-20" },
    { name: "Teo", relation: "child", birthDate: "2026-06-10" },
    { name: "Ya nació", relation: "expected", birthDate: "2026-11-01" },
  ];
  expect(
    upcomingMilestones(people, "2026-12-04", 30).map((entry) => [
      entry.person.name,
      entry.expected,
      entry.milestone.inDays,
    ])
  ).toEqual([
    ["Teo", false, 6],
    ["Bebé", true, 16],
  ]);
});

describe("session trigger", () => {
  const ZONE_NY = "America/New_York";
  const trigger = { type: "session", daysBefore: 2 } as const;
  const withSession = (sessionAt: string | null) =>
    client({ cards: [card({ id: 21, title: "Smash Cake", sessionAt })] });

  test("two days before, once per date, with day and time", () => {
    const ana = withSession("2026-12-18T15:00:00Z");
    expect(occurrences(trigger, ana, "2026-12-16", ZONE_NY)).toEqual([
      {
        key: "x:21:2026-12-18",
        cardId: 21,
        vars: {
          sesion: "Smash Cake",
          fecha: "viernes, 18 de diciembre",
          hora: "10:00",
        },
      },
    ]);
    expect(occurrences(trigger, ana, "2026-12-15", ZONE_NY)).toEqual([]);
  });

  test("catch-up stops once the session has passed", () => {
    const ana = withSession("2026-12-18T15:00:00Z");
    expect(occurrences(trigger, ana, "2026-12-18", ZONE_NY)).toHaveLength(1);
    expect(occurrences(trigger, ana, "2026-12-19", ZONE_NY)).toEqual([]);
  });

  test("a day-only session has no time; no date, nothing", () => {
    const ana = withSession("2026-12-18T05:00:00Z");
    expect(occurrences(trigger, ana, "2026-12-16", ZONE_NY)[0]?.vars.hora).toBe(
      ""
    );
    expect(
      occurrences(trigger, withSession(null), "2026-12-16", ZONE_NY)
    ).toEqual([]);
  });

  test("cleaned and described", () => {
    expect(toTrigger({ type: "session", daysBefore: 99 })).toEqual({
      type: "session",
      daysBefore: 60,
    });
    expect(describeTrigger({ type: "session", daysBefore: 0 }, String)).toBe(
      "El día de la sesión"
    );
    expect(describeTrigger(trigger, String)).toBe("2 días antes de la sesión");
  });
});

describe("session trigger and pending dates", () => {
  test("a date the client proposed gets no reminder until confirmed", () => {
    const pending = client({
      cards: [
        card({
          id: 22,
          sessionAt: "2026-12-18T15:00:00Z",
          sessionPending: true,
        }),
      ],
    });
    expect(
      occurrences(
        { type: "session", daysBefore: 2 },
        pending,
        "2026-12-16",
        "America/New_York"
      )
    ).toEqual([]);
  });
});

describe("unpaid bookings (deposit)", () => {
  const trigger = { type: "unpaid", daysAfter: 1 } as const;
  const waiting = (holdUntil: string | null) =>
    client({ cards: [card({ id: 31, title: "Newborn de Leo", holdUntil })] });
  // 4 dic 2026, 17:00 in New York.
  const until = "2026-12-04T22:00:00Z";

  test("the day after the deadline, once per booking", () => {
    expect(occurrences(trigger, waiting(until), "2026-12-04", ZONE)).toEqual(
      []
    );
    expect(occurrences(trigger, waiting(until), "2026-12-05", ZONE)).toEqual([
      {
        key: "u:31:2026-12-04",
        cardId: 31,
        vars: { sesion: "Newborn de Leo" },
      },
    ]);
    expect(occurrences(trigger, waiting(until), "2026-12-08", ZONE)).toEqual(
      []
    );
  });

  test("not for paid or confirmed bookings", () => {
    expect(occurrences(trigger, waiting(null), "2026-12-05", ZONE)).toEqual([]);
  });

  test("never on the day itself", () => {
    expect(toTrigger({ type: "unpaid", daysAfter: 0 })).toEqual(trigger);
    expect(describeTrigger(trigger, String)).toBe(
      "1 día después de una prereserva sin pagar"
    );
  });
});
