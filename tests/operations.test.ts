import { expect, it } from "vitest";
import { operationsAction } from "../features/operations/schema";
const valid = (command: object) =>
  operationsAction.safeParse({ action: "operations", command }).success;
const target = { id: "cb675e83-c997-4920-9132-323fa752494a", revision: 1 };
it("requires a reason and current revision", () => {
  const change = {
    op: "status",
    tab: "tenants",
    active: false,
    ...target,
    reason: "Duplicate gym",
  };
  expect(valid(change)).toBe(true);
  expect(valid({ ...change, reason: "     " })).toBe(false);
  expect(valid({ ...change, revision: 0 })).toBe(false);
});
it("rejects injected gym or operator and blank replies", () => {
  const reply = { op: "reply", tab: "support", ...target, body: "Question" };
  expect(valid(reply)).toBe(true);
  for (const extra of [
    { tenant: target.id },
    { staff: true },
    { body: " " },
    { body: "a".repeat(801) },
  ])
    expect(valid({ ...reply, ...extra })).toBe(false);
});
it("requires future follow-ups for open stages only", () => {
  const next = {
    op: "advance",
    tab: "sales",
    ...target,
    stage: "trial",
    outcome: "Started",
    due: null,
  };
  expect(valid(next)).toBe(false);
  expect(
    valid({ ...next, due: new Date(Date.now() + 86400000).toISOString() }),
  ).toBe(true);
  expect(valid({ ...next, stage: "paid" })).toBe(true);
  expect(valid({ ...next, due: "2000-01-01T00:00:00Z" })).toBe(false);
});
it("rejects private projections and unbounded pages", () => {
  expect(valid({ op: "list", tab: "members", page: 0 })).toBe(false);
  expect(valid({ op: "list", tab: "audit", page: -1 })).toBe(false);
});
