import { describe, expect, test } from "vitest";
import {
  accountPrefill,
  ONBOARDING_STEPS,
  onboardingProgress,
  PAYMENTS_STATUS_TEXT,
  paymentsStatus,
  stepOf,
  toPaymentsStatus,
} from "../lib/payments";

const user = (field: string) => ({ awaitingFrom: "user", field });
const stripe = (field: string) => ({ awaitingFrom: "stripe", field });

// What Stripe asked a fresh account in the sandbox (27 dic 2026), after
// Uphotox filled the activity (MCC) and the phone.
const FRESH = [
  "external_account",
  "identity.attestations.terms_of_service.account.date",
  "identity.attestations.terms_of_service.account.ip",
  "identity.entity_type",
  "representative.date_of_birth.day",
  "representative.email",
  "representative.given_name",
].map(user);

describe("payments status", () => {
  test("no account, nothing yet", () => {
    expect(paymentsStatus(null)).toBe("none");
  });

  test("card payments on is ready, even with something asked for later", () => {
    expect(
      paymentsStatus({ cardPayments: "active", requirements: [user("x")] })
    ).toBe("active");
  });

  test("waiting for the studio is incomplete; only Stripe left is review", () => {
    expect(
      paymentsStatus({ cardPayments: "restricted", requirements: FRESH })
    ).toBe("incomplete");
    expect(
      paymentsStatus({
        cardPayments: "pending",
        requirements: [stripe("identity.individual.id_numbers")],
      })
    ).toBe("review");
    expect(paymentsStatus({ cardPayments: null, requirements: [] })).toBe(
      "review"
    );
  });

  test("stored values are made safe", () => {
    expect(toPaymentsStatus("active")).toBe("active");
    expect(toPaymentsStatus("weird")).toBe("none");
    expect(toPaymentsStatus(null)).toBe("none");
  });

  test("every status has its text", () => {
    for (const status of ["none", "incomplete", "review", "active"] as const) {
      expect(PAYMENTS_STATUS_TEXT[status].title.length).toBeGreaterThan(0);
    }
  });
});

describe("onboarding cards", () => {
  test("each Stripe field falls in its card", () => {
    expect(stepOf("external_account")).toBe("bank");
    expect(stepOf("identity.attestations.terms_of_service.account.ip")).toBe(
      "terms"
    );
    expect(stepOf("representative.date_of_birth.day")).toBe("you");
    expect(stepOf("identity.individual.address.city")).toBe("you");
    expect(stepOf("identity.entity_type")).toBe("business");
    expect(stepOf("identity.business_details.registered_name")).toBe(
      "business"
    );
    expect(stepOf("configuration.merchant.mcc")).toBe("business");
  });

  test("four cards, in order", () => {
    expect(ONBOARDING_STEPS.map((step) => step.id)).toEqual([
      "business",
      "you",
      "bank",
      "terms",
    ]);
  });

  test("nothing is done without an account or on a fresh one", () => {
    const none = onboardingProgress(null);
    expect(Object.values(none).every((done) => !done)).toBe(true);
    const fresh = onboardingProgress({
      cardPayments: "restricted",
      requirements: FRESH,
    });
    expect(fresh).toEqual({
      business: false,
      you: false,
      bank: false,
      terms: false,
    });
  });

  test("a card is done when nothing of its part waits for the studio", () => {
    expect(
      onboardingProgress({
        cardPayments: "restricted",
        requirements: [user("external_account"), stripe("representative.ssn")],
      })
    ).toEqual({ business: true, you: true, bank: false, terms: true });
  });
});

describe("what Uphotox fills in for Stripe", () => {
  test("booking form as the website, WhatsApp as the phone, photography", () => {
    const prefill = accountPrefill({
      appUrl: "https://app.uphotox.com/",
      email: "dueña@example.com",
      name: "  Lente Libre ",
      slug: "lente-libre",
      whatsapp: "13055550123",
    });
    expect(prefill).toEqual({
      displayName: "Lente Libre",
      email: "dueña@example.com",
      businessUrl: "https://app.uphotox.com/reservar/lente-libre",
      phone: "+13055550123",
      mcc: "7221",
      productDescription: "Sesiones de fotografía y fotos impresas",
    });
  });

  test("without a form or a valid phone", () => {
    const prefill = accountPrefill({
      appUrl: "https://app.uphotox.com",
      email: null,
      name: "",
      slug: null,
      whatsapp: "123",
    });
    expect(prefill.businessUrl).toBe("https://uphotox.com");
    expect(prefill.phone).toBeNull();
    expect(prefill.displayName).toBe("Estudio");
  });
});
