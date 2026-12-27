// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({
  env: { NEXT_PUBLIC_APP_URL: "https://app.example.com" },
}));
vi.mock("@repo/database/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/brand-assets", () => ({ brandAssetUrl: () => null }));

const sendEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/email", () => ({ isEmailEnabled: () => true, sendEmail }));

import { sendDeliveryReminders } from "@/lib/delivery-notify";

const NOW = new Date("2026-12-27T14:00:00Z");
const EXPIRES = "2027-01-02T14:00:00Z";

const row = (studio: object = {}) => ({
  id: 7,
  studio_id: 1,
  card_id: 3,
  token: "t".repeat(43),
  status: "sent",
  sent_at: "2026-10-04T14:00:00Z",
  expires_at: EXPIRES,
  purged_at: null,
  downloaded_at: null,
  reminded_at: null,
  photos: [{ count: 12 }],
  card: {
    title: "Mateo",
    client: { full_name: "Laura Gómez", email: "laura@example.com" },
  },
  studio: {
    name: "Estudio Luz",
    whatsapp: null,
    timezone: "America/New_York",
    brand_logo_path: null,
    owner: { email: "luz@example.com" },
    modules: ["deliveries"],
    suspended_at: null,
    billing_status: "comp",
    trial_ends_at: null,
    current_period_end: null,
    ...studio,
  },
});

/** The few queries the reminder makes, over one delivery. */
const fakeAdmin = (delivery: ReturnType<typeof row>, claimed: boolean) => {
  const events: object[] = [];
  const query = (result: unknown) => {
    const chain: Record<string, unknown> = {
      // biome-ignore lint/suspicious/noThenProperty: a query is awaited.
      then: (resolve: (value: unknown) => void) =>
        resolve({ data: result, error: null }),
      maybeSingle: () => Promise.resolve({ data: delivery, error: null }),
    };
    for (const step of ["eq", "is", "not", "gt", "lte", "order", "limit"]) {
      chain[step] = () => chain;
    }
    chain.select = () => chain;
    return chain;
  };

  return {
    events,
    client: {
      from: () => ({
        select: () => query([delivery]),
        update: () => query(claimed ? [{ id: delivery.id }] : []),
        insert: (event: object) => {
          events.push(event);
          return Promise.resolve({ error: null });
        },
      }),
    } as unknown as Parameters<typeof sendDeliveryReminders>[0],
  };
};

describe("the reminder before the link closes", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    sendEmail.mockReset().mockResolvedValue({ status: "sent" });
  });

  test("goes to the client once, and is logged in the card", async () => {
    const { client, events } = fakeAdmin(row(), true);

    expect(await sendDeliveryReminders(client, NOW)).toBe(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0]?.[0]).toMatchObject({
      to: "laura@example.com",
      subject:
        "Tienes hasta el 2 de enero para descargar tus fotos · Estudio Luz",
      idempotencyKey: `delivery/7/reminder/${EXPIRES}`,
    });
    expect(events).toMatchObject([{ card_id: 3, kind: "email_sent" }]);
  });

  test("not when another run took it, nor with the module off", async () => {
    expect(
      await sendDeliveryReminders(fakeAdmin(row(), false).client, NOW)
    ).toBe(0);
    expect(
      await sendDeliveryReminders(
        fakeAdmin(row({ modules: ["galleries"] }), true).client,
        NOW
      )
    ).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
