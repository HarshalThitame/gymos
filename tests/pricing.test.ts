import { expect, it } from "vitest";
import { revision, inr } from "../features/operations/pricing";
const plan = {
  id: "cb675e83-c997-4920-9132-323fa752494a",
  revision: 4,
  code: "growth",
  available: true,
  monthly: 79900,
  annual: 799900,
  cap: 300,
  graceDays: 0,
};
const values = {
  monthly: "799.00",
  annual: "7999",
  cap: "300",
  graceDays: "0",
};
it("preserves paise and the source identity", () => {
  expect(
    revision(
      plan,
      { ...values, monthly: "800.01", annual: "8000.9" },
      "  Rate review ",
    ),
  ).toMatchObject({
    id: plan.id,
    revision: 4,
    monthly: 80001,
    annual: 800090,
    reason: "Rate review",
  });
  expect(inr(1234567)).toBe("₹12,345.67");
});
it.each(["1e2", "-1", "1.005", "0.99", "1000000.01", "1,000", "", "NaN"])(
  "rejects invalid amounts %s",
  (monthly) =>
    expect(
      revision(plan, { ...values, monthly }, "test change"),
    ).toBeUndefined(),
);
it("rejects unchanged terms, retired versions, invalid reasons and limits", () => {
  expect(revision(plan, values, "No change")).toBeUndefined();
  const next = { ...values, cap: "301" };
  expect(
    revision({ ...plan, available: false }, next, "retired"),
  ).toBeUndefined();
  expect(revision(plan, next, "    ")).toBeUndefined();
  expect(
    revision(plan, { ...next, graceDays: "31" }, "reason"),
  ).toBeUndefined();
  expect(revision(plan, { ...next, cap: "0" }, "reason")).toBeUndefined();
});

import { operationsAction } from "../features/operations/schema";
const query = {
  op: "subscriptions",
  tab: "tenants",
  page: 0,
  status: "past_due",
  cycle: "monthly",
};
it("accepts the server subscription filter contract", () =>
  expect(
    operationsAction.safeParse({ action: "operations", command: query })
      .success,
  ).toBe(true));
it.each([
  { page: -1 },
  { page: 100001 },
  { status: "paid" },
  { cycle: "weekly" },
  { tenant: "any" },
  { tab: "support" },
])("rejects invalid subscription filters %j", (patch) =>
  expect(
    operationsAction.safeParse({
      action: "operations",
      command: { ...query, ...patch },
    }).success,
  ).toBe(false),
);
