import { describe, expect, test } from "vitest";
import { DEFAULT_HOURS } from "../lib/calendar";
import {
  type CallSettings,
  callBusy,
  callSlots,
  callWhen,
  isFreeSlot,
  slotDays,
  zoneLabel,
} from "../lib/setup-call";
import {
  dueTip,
  extraDays,
  feedbackSource,
  fillTip,
  firstName,
  getsTips,
  isTestAddress,
  nextTip,
  type StudioProgress,
  studioDay,
  tipHolds,
  tipLink,
  whatsappOpener,
} from "../lib/tips";

const NINE_AM = /^9:00\sa\.\sm\.$/u;
const HALF_PAST_TWO = /2:30\sp\.\sm\./u;
const NOW = Date.parse("2026-12-27T15:00:00Z");
const DAY = 86_400_000;
const ZONE = "America/New_York";

const fresh: StudioProgress = {
  billingStatus: "trialing",
  boards: 1,
  callBooked: false,
  cards: 0,
  formEnabled: false,
  galleriesSent: 0,
  hasLogo: false,
  lastSeenAt: NOW,
  members: 1,
  modules: ["galleries", "crm", "campaigns", "catalog", "booking", "calendar"],
  sessionTypes: 0,
  whatsapp: false,
};

const setUp: StudioProgress = {
  ...fresh,
  whatsapp: true,
  hasLogo: true,
  sessionTypes: 3,
  formEnabled: true,
  billingStatus: "active",
};

const tips = [
  { id: 1, day: 0, condition: "always", enabled: true },
  { id: 2, day: 1, condition: "no_offers", enabled: true },
  { id: 9, day: 2, condition: "stalled", enabled: true },
  { id: 3, day: 2, condition: "always", enabled: true },
  { id: 4, day: 3, condition: "no_gallery", enabled: true },
  { id: 5, day: 5, condition: "always", enabled: false },
];

describe("studioDay", () => {
  test("counts days in the studio's zone, 0 on sign-up", () => {
    expect(studioDay("2026-12-27T14:00:00Z", NOW, ZONE)).toBe(0);
    // 22:00 in New York on the 26th is already the 27th in UTC.
    expect(studioDay("2026-12-27T03:00:00Z", NOW, ZONE)).toBe(1);
    expect(studioDay("2026-12-24T15:00:00Z", NOW, ZONE)).toBe(3);
  });

  test("stops counting after the month", () => {
    expect(studioDay("2026-01-01T15:00:00Z", NOW, ZONE)).toBe(33);
  });
});

describe("tipHolds", () => {
  test("conditions follow what the studio did", () => {
    expect(tipHolds("no_offers", fresh, NOW)).toBe(true);
    expect(tipHolds("no_offers", setUp, NOW)).toBe(false);
    expect(tipHolds("no_form", fresh, NOW)).toBe(true);
    expect(tipHolds("not_paying", setUp, NOW)).toBe(false);
    expect(tipHolds("made_up", fresh, NOW)).toBe(false);
  });

  test("never about a module the studio does not have", () => {
    const noBooking = { ...fresh, modules: ["galleries"] };
    expect(tipHolds("no_form", noBooking, NOW)).toBe(false);
    expect(tipHolds("no_gallery", noBooking, NOW)).toBe(true);
  });

  test("stalled: two days away or «Primeros pasos» pending, no call booked", () => {
    expect(tipHolds("stalled", fresh, NOW)).toBe(true);
    expect(tipHolds("stalled", { ...setUp, lastSeenAt: NOW - DAY }, NOW)).toBe(
      false
    );
    expect(
      tipHolds("stalled", { ...setUp, lastSeenAt: NOW - 2 * DAY }, NOW)
    ).toBe(true);
    expect(tipHolds("stalled", { ...fresh, callBooked: true }, NOW)).toBe(
      false
    );
  });
});

describe("dueTip", () => {
  const due = (day: number, progress = fresh, sent: number[] = []) =>
    dueTip(tips, {
      day,
      now: NOW,
      progress,
      sent: new Set(sent),
      sentToday: false,
    })?.id ?? null;

  test("the welcome on day 0, one a day, each once", () => {
    expect(due(0)).toBe(1);
    expect(due(0, fresh, [1])).toBe(null);
    expect(
      dueTip(tips, {
        day: 1,
        now: NOW,
        progress: fresh,
        sent: new Set([1]),
        sentToday: true,
      })
    ).toBe(null);
  });

  test("the call offer goes first when the studio stalls", () => {
    expect(due(2, fresh, [1, 2])).toBe(9);
    expect(due(2, setUp, [1])).toBe(3);
  });

  test("a missed tip still goes a couple of days later, not after", () => {
    expect(due(4, setUp, [1, 3])).toBe(4);
    expect(due(6, setUp, [1, 3])).toBe(null);
  });

  test("a stalled tip waits for the rest of the month", () => {
    const away = { ...setUp, lastSeenAt: NOW - 5 * DAY };
    expect(due(12, away, [1, 3])).toBe(9);
    expect(due(31, away, [1, 3])).toBe(null);
  });

  test("conditions and switched-off tips are skipped", () => {
    expect(due(1, setUp, [1])).toBe(null);
    expect(due(5, setUp, [1, 3, 4, 9])).toBe(null);
  });

  test("nextTip tells the panel what comes next", () => {
    expect(
      nextTip(tips, { day: 0, now: NOW, progress: setUp, sent: new Set([1]) })
        ?.id
    ).toBe(3);
    expect(
      nextTip(tips, { day: 0, now: NOW, progress: fresh, sent: new Set([1]) })
        ?.id
    ).toBe(2);
  });
});

describe("audience", () => {
  const row = {
    billing_status: "trialing",
    created_at: "2026-12-25T00:00:00Z",
    current_period_end: null,
    suspended_at: null,
    tips_stopped_at: null,
    trial_ends_at: "2027-01-01T00:00:00Z",
  };

  test("trying or paying studios that did not say no", () => {
    expect(getsTips(row, NOW)).toBe(true);
    expect(getsTips({ ...row, billing_status: "comp" }, NOW)).toBe(false);
    expect(
      getsTips({ ...row, tips_stopped_at: "2026-12-26T00:00:00Z" }, NOW)
    ).toBe(false);
    expect(
      getsTips({ ...row, trial_ends_at: "2026-12-20T00:00:00Z" }, NOW)
    ).toBe(false);
  });

  test("the browser tests' addresses", () => {
    expect(isTestAddress("delivered+x@resend.dev")).toBe(true);
    expect(isTestAddress("ana@gmail.com")).toBe(false);
  });
});

describe("text", () => {
  const values = { name: "Ana", studioName: "Foto Ana", daysLeft: 4 };

  test("merge fields", () => {
    expect(fillTip("Hola {nombre}: {estudio}, {dias} días", values)).toBe(
      "Hola Ana: Foto Ana, 4 días"
    );
  });

  test("without a name the sentence still reads well", () => {
    const blank = { ...values, name: "" };
    expect(fillTip("Hola {nombre}:", blank)).toBe("Hola:");
    expect(fillTip("¿Qué te faltó, {nombre}?", blank)).toBe("¿Qué te faltó?");
    expect(fillTip("{nombre}, ¿lo dejamos listo?", blank)).toBe(
      "¿lo dejamos listo?"
    );
  });

  test("first name", () => {
    expect(firstName("  Ana María López ")).toBe("Ana");
    expect(firstName(null)).toBe("");
  });

  test("buttons go to the app's screens the studio has", () => {
    expect(tipLink("/llamada", [])?.href).toBe("/llamada");
    expect(tipLink("/galerias", ["galleries"])?.href).toBe("/galerias");
    expect(tipLink("/galerias", [])).toBe(null);
    expect(tipLink("https://example.com", ["galleries"])).toBe(null);
  });

  test("WhatsApp opener offers help with the first thing missing", () => {
    expect(whatsappOpener(fresh, values)).toContain("a dejar listo tu estudio");
    expect(whatsappOpener(setUp, values)).toContain("a pasar tus sesiones");
  });

  test("feedback source", () => {
    expect(feedbackSource("consejo-10")).toBe("consejo-10");
    expect(feedbackSource("<script>")).toBe(null);
  });
});

describe("courtesy days", () => {
  const createdAt = "2026-12-20T15:00:00Z";

  test("counted from the old end when the trial gets longer", () => {
    expect(
      extraDays({
        createdAt,
        previousEnd: "2026-12-30T15:00:00Z",
        newEnd: "2027-01-04T15:00:00Z",
        now: NOW,
      })
    ).toBe(5);
  });

  test("from today when the old end had passed", () => {
    expect(
      extraDays({
        createdAt,
        previousEnd: "2026-12-25T15:00:00Z",
        newEnd: "2027-01-03T15:00:00Z",
        now: NOW,
      })
    ).toBe(7);
  });

  test("saving the same end again counts from the first 7 days", () => {
    expect(
      extraDays({
        createdAt: "2026-12-24T15:00:00Z",
        previousEnd: "2027-01-03T15:00:00Z",
        newEnd: "2027-01-03T15:00:00Z",
        now: NOW,
      })
    ).toBe(3);
  });
});

describe("set-up call", () => {
  const settings: CallSettings = {
    enabled: true,
    hours: DEFAULT_HOURS,
    maxDays: 7,
    meetingUrl: null,
    minNoticeHours: 12,
    minutes: 15,
    notifyEmails: [],
    timeZone: ZONE,
  };

  test("half-hour starts inside the hours, after the notice", () => {
    const slots = callSlots(settings, [], NOW);
    // Sunday 27: closed. Monday 28 opens at 9:00 New York = 14:00 UTC.
    expect(slots[0]?.day).toBe("2026-12-28");
    expect(slots[0]?.starts[0]).toBe(Date.parse("2026-12-28T14:00:00Z"));
    expect(slots[0]?.starts[1]).toBe(Date.parse("2026-12-28T14:30:00Z"));
  });

  test("a booked call or a busy appointment takes its slot", () => {
    const start = Date.parse("2026-12-28T14:00:00Z");
    const booked = callBusy([
      { starts_at: "2026-12-28T14:00:00Z", ends_at: "2026-12-28T14:15:00Z" },
    ]);
    expect(isFreeSlot(settings, booked, NOW, start)).toBe(false);
    expect(isFreeSlot(settings, [], NOW, start)).toBe(true);

    const busy = callBusy(
      [],
      [
        { start, end: start + 3_600_000, allDay: false, free: false },
        { start, end: start + 3_600_000, allDay: true, free: false },
      ]
    );
    expect(busy).toHaveLength(1);
    expect(isFreeSlot(settings, busy, NOW, start + 1_800_000)).toBe(false);
  });

  test("times read as the studios read them: by day, 12-hour clock", () => {
    const starts = callSlots(settings, [], NOW).flatMap(
      (group) => group.starts
    );
    const days = slotDays(starts, ZONE, 2);
    expect(days).toHaveLength(2);
    expect(days[0]?.short).toBe("lun 28");
    expect(days[0]?.times[0]?.label).toMatch(NINE_AM);
    expect(days[0]?.times[0]?.afternoon).toBe(false);
    expect(days[0]?.times.at(-1)?.afternoon).toBe(true);
    expect(callWhen("2026-12-28T19:30:00Z", ZONE)).toMatch(HALF_PAST_TWO);
    expect(zoneLabel(ZONE)).toBe("Miami / Nueva York (hora del Este)");
    expect(zoneLabel("Asia/Tokyo")).toBe("Asia/Tokyo");
  });
});
