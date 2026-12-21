import { z } from "zod";
const revision = z.int().positive();
const target = { member: z.uuid(), revision };
const change = {
  ...target,
  id: z.uuid(),
  reason: z.string().trim().min(1).max(200),
};
export const contractAction = z.strictObject({
  action: z.literal("contracts"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({
      op: z.literal("list"),
      number: z
        .string()
        .regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/)
        .optional(),
    }),
    z
      .strictObject({
        op: z.literal("plan"),
        code: z.string().regex(/^[A-Z0-9_-]{1,24}$/),
        revision: z.int().nonnegative(),
        price: z.int().min(1).max(1000000000),
        unit: z.enum(["days", "months"]),
        duration: z.int().min(1).max(1825),
      })
      .refine((c) => c.unit === "days" || c.duration <= 60),
    z.strictObject({
      op: z.literal("start"),
      ...target,
      plan: z.uuid(),
      start: z.iso.date().optional(),
    }),
    z.strictObject({
      op: z.literal("freeze"),
      ...change,
      days: z.int().min(1).max(90),
    }),
    z.strictObject({ op: z.literal("resume"), ...change }),
    z.strictObject({ op: z.literal("cancel"), ...change }),
  ]),
});
export type Plan = {
  id: string;
  code: string;
  revision: number;
  price: number;
  unit: string;
  duration: number;
};
export type Period = {
  id: string;
  terms: Plan;
  start_date: string;
  last_day: string;
  cancelled_on: string | null;
  status: string;
  events: string[];
  resumes: string | null;
};
export type Desk = {
  plans: Plan[];
  manage: boolean;
  today: string;
  name: string | null;
  member: string | null;
  revision: number | null;
  periods: Period[] | null;
};
