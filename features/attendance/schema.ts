import { z } from "zod";
const number = z.string().regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/);
export const attendanceAction = z.strictObject({
  action: z.literal("attendance"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({ op: z.literal("list"), number: number.optional() }),
    z.strictObject({
      op: z.literal("manual"),
      number,
      reason: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .regex(/^[^\p{Cc}]+$/u)
        .optional(),
    }),
    z.strictObject({ op: z.literal("checkout"), visit: z.uuid() }),
    z.strictObject({ op: z.literal("provision") }),
    z.strictObject({ op: z.literal("rotate"), device: z.uuid() }),
    z.strictObject({ op: z.literal("revoke"), device: z.uuid() }),
    z.strictObject({
      op: z.literal("scan"),
      token: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  ]),
});
export type Command = z.infer<typeof attendanceAction>["command"];
