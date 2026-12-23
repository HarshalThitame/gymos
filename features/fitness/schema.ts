import { z } from "zod";

const id = z.uuid();
const day = z.iso.date();
const revision = z.int().min(0).max(2147483646);
const text = (max: number) => z.string().trim().min(1).max(max).refine(
  (s) => !Array.from(s).some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127),
);
const member = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/);
const subject = { member, assignment: id };
const plan = { ...subject, revision, publish: z.boolean(), effective: day };
const entry = { ...subject, revision, day };
const value = (max: number) => z.number().positive().max(max).multipleOf(0.01);

export const fitnessAction = z.strictObject({
  action: z.literal("fitness"),
  branch: id,
  command: z.union([
    z.strictObject({ op: z.enum(["roster", "library", "mine"]) }),
    z.strictObject({ op: z.literal("assignment"), member }),
    z.strictObject({
      op: z.literal("assign"), member, previous: id.nullable(), trainer: id,
      start: day, end: day,
    }).refine((c) => c.start < c.end),
    z.strictObject({ op: z.enum(["end", "history", "notes"]), ...subject }),
    z.strictObject({ op: z.literal("exercise"), name: text(80), instructions: text(500) }),
    z.strictObject({ op: z.literal("note"), ...subject, body: text(1000) }),
    z.strictObject({ op: z.literal("nutrition"), ...plan, body: text(1000) }),
    z.strictObject({
      op: z.literal("workout"), ...plan,
      items: z.array(z.strictObject({
        exercise: id, sets: z.int().min(1).max(50), reps: z.int().min(1).max(500),
      })).min(1).max(30),
    }),
    z.strictObject({
      op: z.literal("log"), ...entry, plan: id, position: z.int().min(1).max(30),
      reps: z.array(z.int().min(1).max(500)).min(1).max(50),
    }),
    z.strictObject({ op: z.literal("measure"), ...entry, metric: z.literal("weight"), unit: z.literal("kg"), value: value(600) }),
    z.strictObject({ op: z.literal("measure"), ...entry, metric: z.enum(["height", "waist"]), unit: z.literal("cm"), value: value(350) }),
    z.strictObject({ op: z.literal("measure"), ...entry, metric: z.literal("bodyFat"), unit: z.literal("%"), value: value(100) }),
  ]),
});
