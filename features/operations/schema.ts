import { z } from "zod";

export const stages = [
  "qualified",
  "conversation",
  "demo",
  "trial",
  "paid",
  "lost",
] as const;
const target = { id: z.uuid(), revision: z.int().positive() };
const text = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((value) => !value.includes("\0"));
const due = z.iso.datetime().refine((v) => Date.parse(v) > Date.now());
const support = z.literal("support");
const sales = z.literal("sales");
export const subscriptionStates = {
  all: "All statuses",
  trialing: "Trialing",
  active: "Active",
  past_due: "Past due",
  review: "Under review",
  expired: "Expired",
  none: "No subscription",
} as const;
export const mandateCycles = {
  all: "All cycles",
  monthly: "Monthly",
  annual: "Annual",
  none: "No running mandate",
} as const;
const optionalDay = z.union([
  z.literal(""),
  z.iso.date().refine((day) => !day.startsWith("0000")),
]);
const auditFields = {
  from: optionalDay,
  to: optionalDay,
  action: text(80, 0),
  operator: z.union([z.literal(""), z.uuid()]),
  search: text(100, 0),
};
const ordered = ({ from, to }: { from: string; to: string }) =>
  !from || !to || from <= to;
export const auditQuery = z.strictObject(auditFields).refine(ordered);
const records = z.literal("records");
const recordPage = z.int().min(0).max(100000);
export const operationsAction = z.strictObject({
  action: z.literal("operations"),
  command: z.discriminatedUnion("op", [
    z
      .strictObject({
        op: z.literal("auditSearch"),
        tab: records,
        page: recordPage,
        ...auditFields,
      })
      .refine(ordered),
    z.strictObject({
      op: z.literal("ticketSearch"),
      tab: records,
      page: recordPage,
      status: z.enum(["all", "open", "closed"]),
      search: text(100, 0),
    }),
    z.strictObject({
      op: z.literal("history"),
      tab: records,
      kind: z.enum(["gym", "lead", "ticket"]),
      id: z.uuid(),
      before: z
        .strictObject({ at: z.iso.datetime({ offset: true }), id: z.uuid() })
        .nullable(),
    }),
    z.strictObject({
      op: z.literal("salesQueue"),
      tab: sales,
      stage: z.enum(["all", ...stages]),
      search: text(60, 0),
      dueOnly: z.boolean(),
      page: z.int().min(0).max(100000),
    }),
    z.strictObject({
      op: z.literal("trialLookup"),
      tab: sales,
      search: text(80, 0),
      page: z.int().min(0).max(100000),
    }),
    z.strictObject({
      op: z.literal("subscriptions"),
      tab: z.literal("tenants"),
      status: z.enum(Object.keys(subscriptionStates)),
      cycle: z.enum(Object.keys(mandateCycles)),
      page: z.int().min(0).max(100000),
    }),
    z.strictObject({
      op: z.literal("gymDirectory"),
      tab: z.literal("gyms"),
      search: text(80, 0),
      access: z.enum(["all", "enabled", "suspended"]),
      trials: z.boolean(),
      sort: z.enum(["newest", "oldest", "name", "slug"]),
      page: z.int().min(0).max(100000),
    }),
    z.strictObject({
      op: z.literal("gymDetail"),
      tab: z.literal("gyms"),
      id: z.uuid(),
    }),
    z.strictObject({ op: z.literal("catalog"), tab: z.literal("catalog") }),
    z.strictObject({
      op: z.literal("revisePlan"),
      tab: z.literal("catalog"),
      ...target,
      monthly: z.int().min(100).max(100000000),
      annual: z.int().min(100).max(100000000),
      cap: z.int().min(1).max(1000000),
      graceDays: z.int().min(0).max(30),
      reason: text(200, 5),
    }),
    z.strictObject({
      op: z.literal("linkTrial"),
      tab: sales,
      ...target,
      subscription: z.uuid(),
      outcome: text(400),
      due,
    }),
    z.strictObject({
      op: z.literal("list"),
      tab: z.enum(["tenants", "support", "sales", "audit"]),
      page: z.int().min(0).max(100000),
    }),
    z.strictObject({
      op: z.literal("status"),
      tab: z.literal("tenants"),
      ...target,
      active: z.boolean(),
      reason: text(200, 5),
    }),
    z.strictObject({
      op: z.literal("open"),
      tab: support,
      subject: text(120, 3),
      body: text(800),
    }),
    z.strictObject({
      op: z.literal("reply"),
      tab: support,
      ...target,
      body: text(800),
    }),
    z.strictObject({ op: z.literal("close"), tab: support, ...target }),
    z.strictObject({
      op: z.literal("lead"),
      tab: sales,
      gym: text(100),
      city: text(80),
      source: text(60),
      contact: z.string().regex(/^\+[1-9]\d{7,14}$/),
      website: z.union([
        z.literal(""),
        z.url({ protocol: /^https$/ }).max(250),
      ]),
      requirements: text(400, 0),
      due,
    }),
    z
      .strictObject({
        op: z.literal("advance"),
        tab: sales,
        ...target,
        stage: z.enum(stages).exclude(["paid"]),
        outcome: text(400),
        due: due.nullable(),
      })
      .refine((v) => (v.stage === "lost") === (v.due === null)),
  ]),
});
