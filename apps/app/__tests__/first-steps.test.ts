import { describe, expect, test } from "vitest";
import { firstSteps, firstStepsPending } from "@/lib/first-steps";

const fresh = {
  billingStatus: "trialing",
  boards: 0,
  formEnabled: false,
  hasLogo: false,
  members: 1,
  modules: ["galleries", "campaigns", "crm", "catalog", "booking"],
  sessionTypes: 0,
  whatsapp: false,
};

describe("first steps", () => {
  test("a new studio: everything to do, in order", () => {
    const steps = firstSteps(fresh);
    expect(steps.map((step) => step.id)).toEqual([
      "whatsapp",
      "brand",
      "offers",
      "form",
      "board",
      "team",
      "plan",
    ]);
    expect(steps.every((step) => !step.done)).toBe(true);
    expect(firstStepsPending(steps)).toBe(true);
  });

  test("without Ofertas or the booking form, their steps are not asked", () => {
    const ids = firstSteps({ ...fresh, modules: ["galleries"] }).map(
      (step) => step.id
    );
    expect(ids).not.toContain("offers");
    expect(ids).not.toContain("form");
  });

  test("done when set up; the team is optional; courtesy counts as a plan", () => {
    const steps = firstSteps({
      ...fresh,
      whatsapp: true,
      hasLogo: true,
      sessionTypes: 2,
      formEnabled: true,
      boards: 1,
      billingStatus: "comp",
    });
    expect(steps.filter((step) => !step.done).map((step) => step.id)).toEqual([
      "team",
    ]);
    expect(firstStepsPending(steps)).toBe(false);
  });
});
