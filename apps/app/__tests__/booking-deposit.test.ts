import { describe, expect, test } from "vitest";
import {
  bookingDepositCents,
  cardHold,
  depositReminderDue,
  firmSessionAt,
  holdState,
  toHoldHours,
} from "../lib/booking-deposit";
import type { Catalog } from "../lib/catalog";

const catalog = {
  packages: [{ id: 10, price: 345 }],
  extras: [
    { id: 20, price: 50 },
    { id: 21, price: 25 },
  ],
} as unknown as Catalog;
const deposit = {
  holdHours: 24,
  policy: null,
  settings: {
    1: { mode: "fixed", amount: 100 },
    2: { mode: "percent", amount: 50 },
    3: { mode: "off", amount: null },
  },
} as const;
const choice = { sessionTypeId: 1, packageId: 10, extraIds: [20] };
const now = Date.parse("2026-12-28T14:00:00Z");
const at = (hours: number) => new Date(now + hours * 3_600_000).toISOString();

describe("deposit when booking", () => {
  test("by session type, on the package and the chosen extras", () => {
    expect(bookingDepositCents(deposit, catalog, choice)).toBe(10_000);
    // 50 % of 345 + 50, in whole dollars.
    expect(
      bookingDepositCents(deposit, catalog, { ...choice, sessionTypeId: 2 })
    ).toBe(19_800);
  });

  test("none: switched off, a type without it, or a percent of nothing", () => {
    expect(bookingDepositCents(null, catalog, choice)).toBeNull();
    expect(
      bookingDepositCents(deposit, catalog, { ...choice, sessionTypeId: 3 })
    ).toBeNull();
    expect(
      bookingDepositCents(deposit, catalog, { ...choice, sessionTypeId: 9 })
    ).toBeNull();
    expect(
      bookingDepositCents(deposit, catalog, {
        sessionTypeId: 2,
        packageId: null,
        extraIds: [20],
      })
    ).toBeNull();
  });

  test("hold hours: only the ones offered, 24 otherwise", () => {
    expect(toHoldHours(2)).toBe(2);
    expect(toHoldHours(5)).toBe(24);
    expect(toHoldHours(null)).toBe(24);
  });
});

describe("a booking that waits for its deposit", () => {
  test("held, then free again", () => {
    expect(holdState(null, now)).toBe("none");
    expect(holdState(at(1), now)).toBe("held");
    expect(holdState(at(-1), now)).toBe("expired");
    expect(holdState(at(0), now)).toBe("expired");
  });

  test("its date does not count as a session until it is firm", () => {
    expect(firmSessionAt({ session_at: at(48), hold_until: at(1) })).toBeNull();
    expect(firmSessionAt({ session_at: at(48), hold_until: null })).toBe(
      at(48)
    );
  });

  test("until when, in the studio's zone", () => {
    expect(cardHold(null, "America/New_York", now)).toBeNull();
    const hold = cardHold("2026-12-29T22:00:00Z", "America/New_York", now);
    expect(hold?.state).toBe("held");
    expect(hold?.until).toContain("29 de diciembre a las 17:00");
  });
});

describe("the reminder", () => {
  const due = (created: number, until: number, extra = {}) =>
    depositReminderDue(
      {
        createdAt: at(created),
        holdUntil: at(until),
        remindedAt: null,
        wanted: true,
        ...extra,
      },
      now
    );

  test("once, while there is time to pay", () => {
    expect(due(-10, 14)).toBe(true);
    expect(due(-0.5, 23.5)).toBe(false);
    expect(due(-23.5, 0.5)).toBe(false);
    expect(due(-30, -6)).toBe(false);
    expect(due(-10, 14, { remindedAt: at(-1) })).toBe(false);
    expect(due(-10, 14, { wanted: false })).toBe(false);
    expect(due(-10, 14, { holdUntil: null })).toBe(false);
  });
});
