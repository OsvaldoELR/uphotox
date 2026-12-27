import { describe, expect, test } from "vitest";
import {
  cleanAnswer,
  cleanOptions,
  type NoticeRow,
  noticeDue,
  noticeLive,
  noticeResults,
  pickNotice,
} from "../lib/notices";

const NOW = Date.parse("2026-12-27T15:00:00Z");
const DAY = 86_400_000;

const base: NoticeRow = {
  id: 1,
  kind: "poll",
  title: "¿Qué te gustaría?",
  body: null,
  options: ["Depósitos", "WhatsApp", "Contratos"],
  multiple: true,
  allow_other: true,
  button_label: null,
  button_path: null,
  audience: "all",
  owners_only: false,
  studio_ids: null,
  starts_at: null,
  ends_at: null,
  repeat_days: 14,
  enabled: true,
};

const viewer = {
  studioId: 7,
  isOwner: false,
  billingStatus: "trialing",
  modules: ["galleries", "catalog"],
};

const none = { answeredAt: new Map(), dismissedAt: new Map() };

describe("noticeLive", () => {
  test("switched on, inside its dates, for this studio and person", () => {
    expect(noticeLive(base, viewer, NOW)).toBe(true);
    expect(noticeLive({ ...base, enabled: false }, viewer, NOW)).toBe(false);
    expect(
      noticeLive({ ...base, starts_at: "2026-12-28T00:00:00Z" }, viewer, NOW)
    ).toBe(false);
    expect(
      noticeLive({ ...base, ends_at: "2026-12-27T00:00:00Z" }, viewer, NOW)
    ).toBe(false);
    expect(noticeLive({ ...base, studio_ids: [8] }, viewer, NOW)).toBe(false);
    expect(noticeLive({ ...base, owners_only: true }, viewer, NOW)).toBe(false);
  });

  test("audience by subscription", () => {
    expect(noticeLive({ ...base, audience: "paying" }, viewer, NOW)).toBe(
      false
    );
    expect(
      noticeLive(
        { ...base, audience: "paying" },
        { ...viewer, billingStatus: "active" },
        NOW
      )
    ).toBe(true);
  });

  test("a button to a screen the studio cannot open is not shown", () => {
    const link = {
      ...base,
      kind: "link",
      button_label: "Ver",
      button_path: "/campanas",
    };
    expect(noticeLive(link, viewer, NOW)).toBe(false);
    expect(noticeLive({ ...link, button_path: "/llamada" }, viewer, NOW)).toBe(
      true
    );
  });
});

describe("noticeDue", () => {
  const ago = (days: number) => NOW - days * DAY;

  test("«Ahora no» hides it repeat_days, or for good with 0", () => {
    const dismissed = { ...none, dismissedAt: new Map([[1, ago(3)]]) };
    expect(noticeDue(base, dismissed, NOW)).toBe(false);
    expect(
      noticeDue(base, { ...none, dismissedAt: new Map([[1, ago(20)]]) }, NOW)
    ).toBe(true);
    expect(
      noticeDue(
        { ...base, repeat_days: 0 },
        { ...none, dismissedAt: new Map([[1, ago(200)]]) },
        NOW
      )
    ).toBe(false);
  });

  test("an answered poll never comes back; an idea box does", () => {
    const answered = { ...none, answeredAt: new Map([[1, ago(30)]]) };
    expect(noticeDue(base, answered, NOW)).toBe(false);
    expect(noticeDue({ ...base, kind: "idea" }, answered, NOW)).toBe(true);
    expect(
      noticeDue(
        { ...base, kind: "idea" },
        { ...none, answeredAt: new Map([[1, ago(2)]]) },
        NOW
      )
    ).toBe(false);
  });
});

describe("pickNotice", () => {
  test("the newest one that is live and due", () => {
    const older = { ...base, id: 1 };
    const newer = { ...base, id: 2, kind: "idea" };
    expect(pickNotice([older, newer], viewer, none, NOW)?.id).toBe(2);
    expect(
      pickNotice(
        [older, newer],
        viewer,
        { ...none, dismissedAt: new Map([[2, NOW]]) },
        NOW
      )?.id
    ).toBe(1);
  });
});

describe("answers", () => {
  test("options from the editor box", () => {
    expect(cleanOptions(" Depósitos \n\nwhatsapp\nWhatsApp\n")).toEqual([
      "Depósitos",
      "whatsapp",
    ]);
  });

  test("only the notice's own options", () => {
    expect(
      cleanAnswer(base, { choices: ["Depósitos", "Inventada"], text: "" })
    ).toEqual({ choices: ["Depósitos"], text: null });
    expect(cleanAnswer(base, { choices: [], text: "  " })).toHaveProperty(
      "error"
    );
    expect(
      cleanAnswer(
        { ...base, multiple: false },
        { choices: ["Depósitos", "WhatsApp"] }
      )
    ).toHaveProperty("error");
    expect(
      cleanAnswer({ ...base, allow_other: false }, { text: "Otra cosa" })
    ).toHaveProperty("error");
  });

  test("an idea needs text", () => {
    expect(
      cleanAnswer({ ...base, kind: "idea" }, { text: "Recordatorios" })
    ).toEqual({
      choices: [],
      text: "Recordatorios",
    });
    expect(cleanAnswer({ ...base, kind: "idea" }, {})).toHaveProperty("error");
  });

  test("results: most chosen first", () => {
    const results = noticeResults(base, [
      { choices: ["WhatsApp"], text: null },
      { choices: ["WhatsApp", "Depósitos"], text: "Inventario" },
    ]);
    expect(results.answers).toBe(2);
    expect(results.texts).toBe(1);
    expect(results.options[0]).toEqual({ option: "WhatsApp", count: 2 });
  });
});
