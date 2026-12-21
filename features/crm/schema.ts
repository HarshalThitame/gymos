import { z } from "zod";
export const stages = [
  "new",
  "contacted",
  "visit",
  "converted",
  "lost",
] as const;
export const filters = [...stages, "due"] as const;
const query = {
  skip: z.int().min(0).max(100000).default(0),
  filter: z.enum(filters).optional(),
};
export const leadsAction = z.strictObject({
  action: z.literal("leads"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({ op: z.literal("list"), ...query }),
    z
      .strictObject({
        op: z.literal("update"),
        ...query,
        id: z.uuid(),
        revision: z.int().positive(),
        stage: z.enum(stages),
        note: z
          .string()
          .trim()
          .min(1)
          .max(300)
          .regex(/^[^<>\p{Cc}]+$/u),
        due: z.iso.datetime().optional(),
        assignee: z.uuid().optional(),
      })
      .refine((c) =>
        ["converted", "lost"].includes(c.stage)
          ? !c.due && !c.assignee
          : !!c.due && !!c.assignee,
      ),
  ]),
});
export const preferencesAction = z.strictObject({
  action: z.literal("preferences"),
  enabled: z.boolean().optional(),
});
export type Stage = (typeof stages)[number];
export type Lead = {
  id: string;
  revision: number;
  stage: Stage;
  message: string;
  phone: string;
  submitted_at: string;
  due_at: string | null;
  assignee: string | null;
  history: { created_at: string; note: string; stage: Stage }[] | null;
};
export type Inbox = {
  items: Lead[];
  staff: { id: string; label: string; me: boolean }[];
};
