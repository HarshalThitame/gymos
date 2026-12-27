import { expect, it } from "vitest";
import {
  period,
  readPlatform,
  readSales,
  readTickets,
} from "../features/operations/analytics";
const range = { from: "2028-02-29", to: "2028-03-01" };
const data = {
  ...range,
  view: "platform",
  today: range.to,
  zone: "Asia/Kolkata",
  unit: "INR-paise",
  source: "database",
  asOf: "2028-03-01T00:00:00Z",
  branch: null,
  next: null,
  rows: [],
  days: [
    { day: range.from, registrations: 0 },
    { day: range.to, registrations: 1 },
  ],
  metrics: {
    gyms: 1,
    trials: 0,
    recurring: 0,
    mrr: 0,
    suspended: 0,
    pastDue: 0,
    openTickets: 0,
    conversions: 0,
    registrations: 1,
    observedFailedInvoices: null,
  },
};
it("rolls the inclusive week over at IST midnight", () => {
  expect(period(7, new Date("2028-02-29T18:29:59Z"))).toEqual({
    from: "2028-02-23",
    to: "2028-02-29",
  });
  expect(period(30, new Date("2028-02-29T18:30:00Z"))).toEqual({
    from: "2028-02-01",
    to: "2028-03-01",
  });
});
it("keeps missing evidence distinct from zero revenue", () => {
  expect(readPlatform(data, range).metrics).toMatchObject({
    mrr: 0,
    observedFailedInvoices: null,
  });
});
it("rejects gaps and mismatched totals", () => {
  expect(() =>
    readPlatform({ ...data, days: data.days.slice(1) }, range),
  ).toThrow();
  expect(() =>
    readPlatform(
      { ...data, metrics: { ...data.metrics, registrations: 2 } },
      range,
    ),
  ).toThrow();
});
it("uses platform aggregates independent of lead rows", () => {
  const counts = readSales({
    summary: { trial: 85 },
    rows: [{ stage: "paid" }],
  });
  expect(counts?.map((s) => s.count)).toEqual([0, 0, 0, 85, 0, 0]);
});
it("distinguishes no leads from missing aggregates", () => {
  expect(readSales({ summary: null, rows: [] })).toEqual([]);
  expect(readSales({ rows: [{}] })).toBeNull();
  expect(readSales({ summary: null, rows: [{}] })).toBeNull();
});
it("retains only three ticket summaries without messages", () => {
  const row = {
    id: "5d442340-20b1-42ff-9ccd-dfb110ae39cb",
    subject: "Help",
    slug: "test",
    closed: false,
  };
  expect(
    readTickets({ rows: Array(4).fill({ ...row, messages: ["private"] }) }),
  ).toEqual([row, row, row]);
});
