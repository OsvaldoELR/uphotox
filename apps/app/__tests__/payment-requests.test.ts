import { describe, expect, test } from "vitest";
import {
  cardBalance,
  checkoutReusable,
  cleanPaymentMethods,
  depositFor,
  depositSettingFor,
  formatMoney,
  type PaymentLine,
  parseMoney,
  paymentBadge,
  paymentDescription,
  paymentRequestMessage,
  requestOptions,
  statusAfterRefund,
  toCents,
} from "../lib/payments";

const paid = (amountCents: number, kind: PaymentLine["kind"] = "other") =>
  ({ amountCents, kind, refundedCents: 0, status: "paid" }) as const;
const pending = (amountCents: number, kind: PaymentLine["kind"] = "other") =>
  ({ amountCents, kind, refundedCents: 0, status: "pending" }) as const;

describe("money", () => {
  test("cents from the catalog's dollars", () => {
    expect(toCents(245)).toBe(24_500);
    expect(toCents("99.99")).toBe(9999);
    expect(toCents(null)).toBeNull();
    expect(toCents("abc")).toBeNull();
  });

  test("whole dollars without cents, cents when there are", () => {
    expect(formatMoney(24_500)).toBe("$245");
    expect(formatMoney(120_050)).toBe("$1,200.50");
    expect(formatMoney(5)).toBe("$0.05");
  });

  test("what the studio types", () => {
    expect(parseMoney("245")).toBe(24_500);
    expect(parseMoney("$1,200.5")).toBe(120_050);
    expect(parseMoney(" 99.99 ")).toBe(9999);
    expect(parseMoney("12,34")).toBeNull();
    expect(parseMoney("-5")).toBeNull();
    expect(parseMoney("")).toBeNull();
  });
});

describe("deposit", () => {
  const studio = { mode: "fixed", amount: 100 } as const;

  test("the type's own setting wins; «studio» falls back", () => {
    expect(depositSettingFor(studio, null)).toEqual(studio);
    expect(depositSettingFor(studio, { mode: "studio", amount: null })).toEqual(
      studio
    );
    expect(depositSettingFor(studio, { mode: "off", amount: null })).toEqual({
      mode: "off",
      amount: null,
    });
    expect(depositSettingFor(studio, { mode: "percent", amount: 30 })).toEqual({
      mode: "percent",
      amount: 30,
    });
  });

  test("fixed, never above the total", () => {
    expect(depositFor(studio, 45_000)).toBe(10_000);
    expect(depositFor(studio, 8000)).toBe(8000);
    expect(depositFor(studio, null)).toBe(10_000);
  });

  test("percent of package and extras, rounded to dollars", () => {
    expect(depositFor({ mode: "percent", amount: 30 }, 45_000)).toBe(13_500);
    expect(depositFor({ mode: "percent", amount: 25 }, 34_900)).toBe(8700);
    expect(depositFor({ mode: "percent", amount: 30 }, null)).toBeNull();
  });

  test("off or too small = none", () => {
    expect(depositFor({ mode: "off", amount: 100 }, 45_000)).toBeNull();
    expect(depositFor({ mode: "percent", amount: 1 }, 1000)).toBeNull();
  });
});

describe("card balance and mark", () => {
  test("paid, pending and due", () => {
    const lines = [
      paid(10_000, "deposit"),
      pending(5000),
      {
        amountCents: 2000,
        kind: "other",
        refundedCents: 0,
        status: "canceled",
      },
    ] as const;
    expect(cardBalance(45_000, lines)).toEqual({
      totalCents: 45_000,
      paidCents: 10_000,
      pendingCents: 5000,
      dueCents: 35_000,
    });
  });

  test("refunds and disputes take money back", () => {
    const lines = [
      {
        amountCents: 10_000,
        kind: "deposit",
        refundedCents: 4000,
        status: "partially_refunded",
      },
      {
        amountCents: 5000,
        kind: "other",
        refundedCents: 5000,
        status: "refunded",
      },
      {
        amountCents: 7000,
        kind: "other",
        refundedCents: 0,
        status: "disputed",
      },
    ] as const;
    expect(cardBalance(30_000, lines).paidCents).toBe(6000);
    expect(paymentBadge(cardBalance(30_000, lines), lines)).toEqual({
      text: "En disputa",
      tone: "warn",
    });
  });

  test("the board's mark", () => {
    const none: PaymentLine[] = [];
    expect(paymentBadge(cardBalance(45_000, none), none)).toBeNull();

    const asked = [pending(10_000, "deposit")];
    expect(paymentBadge(cardBalance(45_000, asked), asked)).toEqual({
      text: "Sin pagar",
      tone: "due",
    });

    const deposit = [paid(10_000, "deposit")];
    expect(paymentBadge(cardBalance(34_500, deposit), deposit)).toEqual({
      text: "Falta $245",
      tone: "due",
    });

    const all = [paid(10_000), paid(24_500)];
    expect(paymentBadge(cardBalance(34_500, all), all)).toEqual({
      text: "Pagado",
      tone: "ok",
    });

    // Without a package price, how much came in.
    expect(paymentBadge(cardBalance(null, deposit), deposit)).toEqual({
      text: "Pagado $100",
      tone: "ok",
    });
  });
});

describe("«Pedir un pago»", () => {
  test("a fresh card: deposit, the whole rest, or another amount", () => {
    expect(
      requestOptions({
        balance: cardBalance(45_000, []),
        depositCents: 10_000,
        payments: [],
      })
    ).toEqual([
      { kind: "deposit", amountCents: 10_000 },
      { kind: "balance", amountCents: 45_000 },
      { kind: "other", amountCents: null },
    ]);
  });

  test("after the deposit, the rest minus what is already asked", () => {
    const lines = [paid(10_000, "deposit"), pending(5000)];
    expect(
      requestOptions({
        balance: cardBalance(45_000, lines),
        depositCents: 10_000,
        payments: lines,
      })
    ).toEqual([
      { kind: "balance", amountCents: 30_000 },
      { kind: "other", amountCents: null },
    ]);
  });

  test("no package price: only another amount", () => {
    expect(
      requestOptions({
        balance: cardBalance(null, []),
        depositCents: null,
        payments: [],
      })
    ).toEqual([{ kind: "other", amountCents: null }]);
  });

  test("an asked deposit is not offered again", () => {
    const lines = [pending(10_000, "deposit")];
    expect(
      requestOptions({
        balance: cardBalance(45_000, lines),
        depositCents: 10_000,
        payments: lines,
      }).map((o) => o.kind)
    ).toEqual(["balance", "other"]);
  });
});

describe("texts", () => {
  test("what the client pays", () => {
    expect(paymentDescription("deposit", "Recién nacido")).toBe(
      "Depósito de tu sesión de recién nacido"
    );
    expect(paymentDescription("balance", null)).toBe("Resto de tu sesión");
    expect(paymentDescription("other", " ")).toBe("Pago de tu sesión");
  });

  test("the WhatsApp message", () => {
    expect(
      paymentRequestMessage({
        amountCents: 10_000,
        clientName: "Ana María López",
        description: "Depósito de tu sesión",
        studioName: "Lente Libre",
        url: "https://app.uphotox.com/pagar/abc",
      })
    ).toBe(
      "Hola Ana, soy de Lente Libre. Este es el enlace para pagar «Depósito de tu sesión» ($100) con tarjeta, Apple Pay o Google Pay: https://app.uphotox.com/pagar/abc"
    );
  });

  test("the studio's ways of being paid", () => {
    expect(
      cleanPaymentMethods([
        " Zelle ",
        "zelle",
        "",
        "Cash   App",
        "x".repeat(50),
      ])
    ).toEqual(["Zelle", "Cash App", "x".repeat(40)]);
    expect(
      cleanPaymentMethods(Array.from({ length: 20 }, (_, i) => `M${i}`))
    ).toHaveLength(12);
  });
});

describe("Stripe pages and refunds", () => {
  const now = new Date("2026-12-27T12:00:00Z");

  test("an open Checkout page is reused while it has time left", () => {
    expect(checkoutReusable("2026-12-27T12:20:00Z", now)).toBe(true);
    expect(checkoutReusable("2026-12-27T12:04:00Z", now)).toBe(false);
    expect(checkoutReusable(null, now)).toBe(false);
  });

  test("status after a refund", () => {
    expect(statusAfterRefund(10_000, 0)).toBe("paid");
    expect(statusAfterRefund(10_000, 4000)).toBe("partially_refunded");
    expect(statusAfterRefund(10_000, 10_000)).toBe("refunded");
  });
});
