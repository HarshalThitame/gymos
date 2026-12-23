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
export const operationsAction = z.strictObject({
  action: z.literal("operations"),
  command: z.discriminatedUnion("op", [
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
        stage: z.enum(stages),
        outcome: text(400),
        due: due.nullable(),
      })
      .refine((v) => ["paid", "lost"].includes(v.stage) === (v.due === null)),
  ]),
});
