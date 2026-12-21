import { expect, it } from "vitest";
import { reportAction, totals } from "../features/analytics/schema";
const action = {
  action: "reports",
  branch: "9cedcddb-4ef9-4f47-89b3-05444f51ebf9",
};
it.each([
  ["2028-02-29", "2028-02-29"],
  ["2026-07-01", "2026-09-30"],
])("accepts %s to %s", (from, to) => {
  expect(
    reportAction.safeParse({ ...action, range: { from, to } }).success,
  ).toBe(true);
});
it.each([
  ["2026-02-29", "2026-03-02"],
  ["2026-01-02", "2026-01-01"],
  ["2026-07-01", "2026-10-01"],
  ["1999-12-31", "2000-01-01"],
  ["2026-03-01T00:00Z", "2026-03-01"],
])("rejects %s to %s", (from, to) => {
  expect(
    reportAction.safeParse({ ...action, range: { from, to } }).success,
  ).toBe(false);
});
it.each([
  { tenant_id: action.branch },
  { role: "owner" },
  { range: { from: "2026-01-01" } },
  { branch: "all" },
  { range: { from: "2026-01-01", to: "2026-01-01", zone: "UTC" } },
])("denies untrusted filters", (extra) => {
  expect(reportAction.safeParse({ ...action, ...extra }).success).toBe(false);
});
it("preserves negative days and integer paise across periods", () => {
  const day = {
    day: "2026-01-01",
    net: 199,
    gross: 199,
    refunds: 0,
    sales: 300,
    expenses: 80,
    visits: 2,
    renewals: 1,
  };
  expect(
    totals([
      day,
      { ...day, day: "2026-01-02", net: -99, gross: 0, refunds: 99, sales: 0 },
    ]),
  ).toEqual({
    net: 100,
    gross: 199,
    refunds: 99,
    sales: 300,
    expenses: 160,
    visits: 4,
    renewals: 2,
  });
});
