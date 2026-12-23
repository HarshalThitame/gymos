import { it, expect } from "vitest";
import { operationsAction } from "../features/operations/schema";
import { subscriptionAction } from "../features/subscriptions/schema";
import { marketingPlans } from "../features/marketing/model";

const id = "cb675e83-c997-4920-9132-323fa752494a";
const revise = {
  op: "revisePlan", tab: "catalog", id, revision: 1, monthly: 59900,
  annual: 599900, cap: 120, graceDays: 3, reason: "New terms",
};
const valid = (command: object) =>
  operationsAction.safeParse({ action: "operations", command }).success;
it("accepts versioned terms and explicit trial attribution", () => {
  expect(valid(revise)).toBe(true);
  expect(valid({ op: "catalog", tab: "catalog" })).toBe(true);
  expect(valid({ op: "linkTrial", tab: "sales", id, revision: 3,
    subscription: id, outcome: "Verified", due: new Date(Date.now()+86400000).toISOString() })).toBe(true);
});
it.each([{ graceDays: -1 }, { graceDays: 31 }, { cap: 0 }, { monthly: 1.5 },
  { annual: 0 }, { revision: 0 }, { reason: " " }, { available: true }])(
  "rejects invalid catalog updates %j", (patch) => expect(valid({ ...revise, ...patch })).toBe(false),
);
it("requires a version and rejects injected payment facts on a plan change", () => {
  const change = { op: "change", id, plan: "growth", cycle: "annual", reason: "Upgrade", version: 2 };
  const accepts = (command: object) =>
    subscriptionAction.safeParse({ action: "subscription", branch: id, command }).success;
  expect(accepts(change)).toBe(true);
  expect(accepts({ ...change, version: undefined })).toBe(false);
  expect(accepts({ ...change, providerPlan: "plan_1" })).toBe(false);
});
it("shares the current catalog with marketing and rejects incomplete offers", () => {
  const offer = { monthly: 99900, annual: 999900, cap: 275 };
  const catalog = { starter: offer, growth: offer, professional: offer };
  expect(marketingPlans(catalog)[1]).toMatchObject(offer);
  expect(() => marketingPlans({ starter: offer })).toThrow();
});
