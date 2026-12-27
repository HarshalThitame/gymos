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
  expect(valid({ ...next, stage: "paid" })).toBe(false);
  expect(valid({ ...next, due: "2000-01-01T00:00:00Z" })).toBe(false);
});
it("rejects private projections and unbounded pages", () => {
  expect(valid({ op: "list", tab: "members", page: 0 })).toBe(false);
  expect(valid({ op: "list", tab: "audit", page: -1 })).toBe(false);
});

const directory = {
  op: "gymDirectory",
  tab: "gyms",
  page: 0,
  search: "",
  access: "all",
  trials: false,
  sort: "newest",
};
it("accepts the supported directory combinations", () => {
  for (const access of ["all", "suspended", "enabled"])
    for (const sort of ["newest", "oldest", "name", "slug"])
      expect(
        valid({ ...directory, access, sort, trials: true, search: "Pune" }),
      ).toBe(true);
});
it.each([
  { page: -1 },
  { page: 0.5 },
  { page: 100001 },
  { search: "x".repeat(81) },
  { search: "\0" },
  { sort: "revenue" },
  { trials: "yes" },
  { access: "expired" },
  { tenant: target.id },
  { limit: 5000 },
])("rejects invalid directory input %j", (patch) => {
  expect(valid({ ...directory, ...patch })).toBe(false);
});
it("limits detail reads to one gym UUID", () => {
  const detail = { op: "gymDetail", tab: "gyms", id: target.id };
  expect(valid(detail)).toBe(true);
  expect(valid({ ...detail, id: "all" })).toBe(false);
  expect(valid({ ...detail, members: true })).toBe(false);
});

it("limits sales reads to authorized fields and bounded pages", () => {
  const query = {
    op: "salesQueue",
    tab: "sales",
    stage: "demo",
    search: "web",
    dueOnly: true,
    page: 0,
  };
  expect(valid(query)).toBe(true);
  for (const extra of [
    { stage: "unknown" },
    { page: -1 },
    { dueOnly: "true" },
    { tenant: target.id },
    { search: "a".repeat(61) },
  ])
    expect(valid({ ...query, ...extra })).toBe(false);
  const lookup = { op: "trialLookup", tab: "sales", search: "", page: 0 };
  expect(valid(lookup)).toBe(true);
  expect(valid({ ...lookup, subscription: target.id })).toBe(false);
});

it("rejects invalid record scopes, dates and cursors", () => {
  const audit = {
    op: "auditSearch",
    tab: "records",
    from: "2026-02-01",
    to: "2026-02-28",
    operator: "",
    action: "",
    search: "",
    page: 0,
  };
  expect(valid(audit)).toBe(true);
  for (const extra of [
    { to: "2026-02-29" },
    { from: "2026-03-01" },
    { operator: "admin" },
    { tenant: target.id },
    { page: -1 },
  ])
    expect(valid({ ...audit, ...extra })).toBe(false);
  const h = {
    op: "history",
    tab: "records",
    kind: "lead",
    id: target.id,
    before: null,
  };
  expect(valid(h)).toBe(true);
  expect(valid({ ...h, kind: "members" })).toBe(false);
  expect(valid({ ...h, before: { id: target.id } })).toBe(false);
  const tickets = {
    op: "ticketSearch",
    tab: "records",
    status: "closed",
    search: "",
    page: 0,
  };
  expect(valid(tickets)).toBe(true);
  expect(valid({ ...tickets, tab: "support" })).toBe(false);
  expect(valid({ ...tickets, status: "unknown" })).toBe(false);
});
