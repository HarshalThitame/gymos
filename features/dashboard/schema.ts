import { z } from "zod";

const date = z.iso.date().regex(/^20\d\d-/);
const instant = z.iso.datetime({ offset: true });
const cursor = z.strictObject({ at: instant, id: z.uuid() });
const view = z.enum(["platform", "owner", "manager", "reception", "trainer", "member"]);
export const dashboardAction = z.strictObject({
  action: z.literal("dashboard"),
  view,
  branch: z.uuid().optional(),
  range: z.strictObject({ from: date, to: date }).refine(({ from, to }) =>
    from <= to && Date.parse(to) - Date.parse(from) <= 365 * 86400000).optional(),
  cursor: cursor.optional(),
}).refine(input => input.view === "platform"
  ? !input.branch && !input.cursor : !!input.branch);

const count = z.int().nonnegative();
const common = {
  asOf: instant, zone: z.string().min(1), today: date, from: date, to: date,
  unit: z.literal("INR-paise"), source: z.literal("database"),
  branch: z.uuid(), next: cursor.nullable(),
};
const task = cursor.extend({ member: z.string(), last: z.iso.date() });
const queue = z.array(task).max(20);
const flow = {
  gross: count, refunds: count, net: z.int(), sales: count, expenses: count,
  visits: count, renewals: count,
};
const desk = { followupsDue: count.nullable() };
const noDays = z.tuple([]);
const history = z.discriminatedUnion("kind", [
  cursor.extend({ kind: z.literal("visit"), departure: instant.nullable(),
    amount: z.null(), receipt: z.null(), refunded: z.null() }),
  cursor.extend({ kind: z.literal("receipt"), departure: z.null(),
    amount: count, receipt: z.string(), refunded: count }),
]);
export const dashboardResponse = z.discriminatedUnion("view", [
  z.strictObject({ ...common, view: z.literal("platform"), branch: z.null(),
    next: z.null(), rows: z.tuple([]),
    days: z.array(z.strictObject({ day: date, registrations: count })).min(1).max(366),
    metrics: z.strictObject({ gyms: count, suspended: count, trials: count, pastDue: count,
      recurring: count, mrr: count, openTickets: count, conversions: count,
      observedFailedInvoices: count.nullable(), registrations: count }),
  }),
  z.strictObject({ ...common, view: z.enum(["owner", "manager"]),
    days: z.array(z.strictObject({ day: date, ...flow })).min(1).max(366), rows: queue,
    metrics: z.strictObject({ ...flow, ...desk, members: count, registrations: count,
      eligible: count, dues: count, ending: count }),
  }),
  z.strictObject({ ...common, view: z.literal("reception"), days: noDays,
    rows: queue, metrics: z.strictObject(desk) }),
  z.strictObject({ ...common, view: z.literal("trainer"), days: noDays,
    rows: queue, metrics: z.strictObject({ assigned: count, drafts: count,
      scheduledWorkouts: count, workoutDays: count }) }),
  z.strictObject({ ...common, view: z.literal("member"), days: noDays,
    rows: z.array(history).max(20), metrics: z.strictObject({
      dues: count, remainingDates: count, scan: z.boolean(),
      pass: z.strictObject({ plan: z.string().nullable(), status: z.string(),
        start: z.iso.date(), last: z.iso.date() }).nullable(),
    }) }),
]);
export type Dashboard = z.infer<typeof dashboardResponse>;
