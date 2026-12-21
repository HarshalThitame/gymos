import { expect, it } from "vitest";
import { contractAction } from "../features/memberships/schema";
const id = "424ac3af-69f7-491d-8448-36bff766d876";
const valid = (command: object) =>
  contractAction.safeParse({ action: "contracts", branch: id, command })
    .success;
const target = { member: id, revision: 1 };
const start = { op: "start", ...target, plan: id };
it("accepts leap day and rejects invalid local dates", () => {
  expect(valid({ ...start, start: "2028-02-29" })).toBe(true);
  expect(valid({ ...start, start: "2027-02-29" })).toBe(false);
});
it.each([
  { paid: true },
  { allocated: 100 },
  { tenant: id },
  { state: "active" },
  { op: "credit" },
  { revision: 0 },
])("rejects untrusted contract inputs %o", (fields) => {
  expect(valid({ ...start, ...fields })).toBe(false);
});
it.each([0, -1, 91, 1.5])("bounds freeze length %i", (days) => {
  expect(valid({ ...target, id, op: "freeze", reason: "Trip", days })).toBe(
    false,
  );
});
it("checks unit-specific duration and integer paise", () => {
  const plan = {
    op: "plan",
    revision: 0,
    code: "BASIC",
    unit: "days",
    duration: 90,
    price: 15500,
  };
  expect(valid(plan)).toBe(true);
  expect(valid({ ...plan, price: 150.5 })).toBe(false);
  expect(valid({ ...plan, unit: "months" })).toBe(false);
});
