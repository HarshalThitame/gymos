import { z } from "zod";
export const subscriptionAction = z.strictObject({
  action: z.literal("subscription"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({ op: z.literal("read") }),
    z.strictObject({ op: z.literal("export") }),
    z.strictObject({
      op: z.literal("checkout"),
      plan: z.enum(["starter", "growth", "professional"]),
      cycle: z.enum(["monthly", "annual"]),
    }),
    z.strictObject({
      op: z.literal("cancel"),
      id: z.uuid(),
      reason: z.string().trim().min(1).max(160),
    }),
  ]),
});
