import { describe, expect, test } from "vitest";
import {
  billingNotice,
  billingOpen,
  billingPublicOpen,
  closesAt,
  daysLeft,
  priceText,
  statusFromStripe,
  stripeTrialEnd,
  trialNoticeDue,
} from "@/lib/billing";

const NOW = Date.parse("2026-12-14T15:00:00Z");
const DAY = 86_400_000;
const at = (days: number) => new Date(NOW + days * DAY).toISOString();

const trial = (days: number) => ({
  billing_status: "trialing",
  trial_ends_at: at(days),
  current_period_end: null,
});

describe("open or closed", () => {
  test("a trial is open until its end", () => {
    expect(billingOpen(trial(3), NOW)).toBe(true);
    expect(billingOpen(trial(-0.01), NOW)).toBe(false);
  });

  test("paying, a failed payment being retried and courtesy stay open", () => {
    for (const status of ["active", "past_due", "comp"]) {
      const row = {
        billing_status: status,
        trial_ends_at: at(-30),
        current_period_end: at(-5),
      };
      expect(billingOpen(row, NOW)).toBe(true);
      expect(closesAt(row)).toBeNull();
    }
  });

  test("a canceled studio closes at the end of its paid period", () => {
    const row = {
      billing_status: "canceled",
      trial_ends_at: null,
      current_period_end: at(2),
    };
    expect(billingOpen(row, NOW)).toBe(true);
    expect(billingOpen({ ...row, current_period_end: at(-1) }, NOW)).toBe(
      false
    );
    expect(billingOpen({ ...row, current_period_end: null }, NOW)).toBe(false);
  });

  test("unknown status: closed", () => {
    expect(
      billingOpen(
        { billing_status: "x", trial_ends_at: at(5), current_period_end: null },
        NOW
      )
    ).toBe(false);
  });

  test("the booking form and gallery keep working 7 days after closing", () => {
    expect(billingPublicOpen(trial(-6), NOW)).toBe(true);
    expect(billingPublicOpen(trial(-7.01), NOW)).toBe(false);
  });

  test("days left round up; none when it never closes", () => {
    expect(daysLeft(trial(6.2), NOW)).toBe(7);
    expect(daysLeft(trial(-2), NOW)).toBe(0);
    expect(
      daysLeft(
        {
          billing_status: "comp",
          trial_ends_at: null,
          current_period_end: null,
        },
        NOW
      )
    ).toBeNull();
  });
});

describe("notices", () => {
  test("trial days, a failed payment, a cancellation, nothing", () => {
    expect(billingNotice(trial(3), NOW)).toEqual({ kind: "trial", days: 3 });
    expect(
      billingNotice(
        {
          billing_status: "past_due",
          trial_ends_at: null,
          current_period_end: at(1),
        },
        NOW
      )
    ).toEqual({ kind: "past_due" });
    expect(
      billingNotice(
        {
          billing_status: "active",
          trial_ends_at: null,
          current_period_end: at(10),
          cancel_at_period_end: true,
        },
        NOW
      )
    ).toEqual({ kind: "canceling", days: 10 });
    expect(
      billingNotice(
        {
          billing_status: "active",
          trial_ends_at: null,
          current_period_end: at(10),
        },
        NOW
      )
    ).toBeNull();
  });

  test("trial emails: «ending» with 2 days left, «ended» once closed, each once", () => {
    expect(trialNoticeDue({ ...trial(5), billing_notice: null }, NOW)).toBe(
      null
    );
    expect(trialNoticeDue({ ...trial(1.5), billing_notice: null }, NOW)).toBe(
      "ending"
    );
    expect(
      trialNoticeDue({ ...trial(1.5), billing_notice: "ending" }, NOW)
    ).toBe(null);
    expect(
      trialNoticeDue({ ...trial(-1), billing_notice: "ending" }, NOW)
    ).toBe("ended");
    expect(trialNoticeDue({ ...trial(-1), billing_notice: null }, NOW)).toBe(
      "ended"
    );
    expect(trialNoticeDue({ ...trial(-1), billing_notice: "ended" }, NOW)).toBe(
      null
    );
    expect(
      trialNoticeDue(
        {
          billing_status: "comp",
          trial_ends_at: at(-1),
          current_period_end: null,
          billing_notice: null,
        },
        NOW
      )
    ).toBe(null);
  });
});

describe("Stripe", () => {
  test("statuses: a Stripe trial counts as active; checkout in progress changes nothing", () => {
    expect(statusFromStripe("active")).toBe("active");
    expect(statusFromStripe("trialing")).toBe("active");
    expect(statusFromStripe("past_due")).toBe("past_due");
    expect(statusFromStripe("unpaid")).toBe("canceled");
    expect(statusFromStripe("canceled")).toBe("canceled");
    expect(statusFromStripe("incomplete")).toBeNull();
  });

  test("subscribing during the trial: first charge when it ends (if 49 h+ away)", () => {
    expect(stripeTrialEnd(trial(5), NOW)).toBe(
      Math.floor((NOW + 5 * DAY) / 1000)
    );
    expect(stripeTrialEnd(trial(1.5), NOW)).toBeUndefined();
    expect(
      stripeTrialEnd(
        {
          billing_status: "comp",
          trial_ends_at: at(5),
          current_period_end: null,
        },
        NOW
      )
    ).toBeUndefined();
  });

  test("prices", () => {
    expect(priceText("month")).toBe("$19 al mes");
    expect(priceText("year")).toBe("$190 al año");
  });
});
