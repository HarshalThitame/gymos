import { z } from "zod";

export const phone = z
  .string()
  .trim()
  .max(32)
  .transform((s) => {
    const digits = s.replace(/[ ()-]/g, "");
    if (/^[6-9]\d{9}$/.test(digits)) return "+91" + digits;
    if (/^91[6-9]\d{9}$/.test(digits)) return "+" + digits;
    return digits;
  })
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/));
const name = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u);
const number = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/);
const status = z.enum(["active", "archived"]);
export const recordSchema = z.strictObject({
  member_no: number,
  name,
  phone,
  status,
});
export type RecordInput = z.infer<typeof recordSchema>;
export type Member = RecordInput & {
  id: string;
  revision: number;
  last_day?: string | null;
  phase?: string | null;
  plan?: string | null;
  visits?: number;
  due?: number;
};
export type Report = {
  issues: { row: number; message: string }[];
  warnings: number[];
  sample?: RecordInput[];
  total?: number;
  digest?: string;
  saved?: number;
};
export type Directory = {
  total?: number;
  today?: string;
  zone?: string;
  used: number;
  cap: number;
  transfer: boolean;
  rows: Member[];
  next: string | null;
};
const filter = {
  owner: z
    .strictObject({
      filter: z.enum([
        "all",
        "eligible",
        "ending",
        "expired",
        "dues",
        "visited",
        "ready",
      ]),
      sort: z.enum(["number", "name", "end", "dues"]),
    })
    .optional(),
  query: z.string().trim().max(100),
  status: z.enum(["all", "active", "archived"]),
};
const file = {
  format: z.enum(["csv", "xlsx"]),
  file: z
    .string()
    .max(1400000)
    .min(4)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/),
};
const version = { id: z.uuid(), revision: z.number().int().positive() };
export const memberAction = z.strictObject({
  action: z.literal("members"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({
      op: z.literal("list"),
      ...filter,
      after: number.optional(),
    }),
    z.strictObject({
      op: z.literal("create"),
      member_no: number,
      name,
      phone,
      adult: z.literal(true),
      reviewed: z.boolean(),
    }),
    z.strictObject({
      op: z.literal("edit"),
      ...version,
      name,
      phone,
      reviewed: z.boolean(),
    }),
    z.strictObject({ op: z.enum(["archive", "restore"]), ...version }),
    z.strictObject({ op: z.literal("preview"), ...file }),
    z.strictObject({
      op: z.literal("import"),
      ...file,
      digest: z.string().regex(/^[a-f0-9]{64}$/),
      adult: z.literal(true),
      reviewed: z.boolean(),
    }),
    z.strictObject({ op: z.literal("export"), ...filter, format: file.format }),
  ]),
});
export type MemberAction = z.infer<typeof memberAction>;
