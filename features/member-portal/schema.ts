import { z } from "zod";
export const portalAction = z.strictObject({ action: z.literal("portal") });
export const invitation = z
  .strictObject({
    action: z.literal("invite"),
    email: z.email().max(254).toLowerCase(),
    branch: z.uuid(),
    role: z.enum(["manager", "reception", "trainer", "member"]),
    number: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/)
      .optional(),
  })
  .refine((v) => (v.role === "member") === Boolean(v.number));
export const tokenPattern = /^[a-f0-9]{64}$/;
export const sections = [
  "home",
  "fitness",
  "pass",
  "scan",
  "attendance",
  "receipts",
  "preferences",
] as const;
export type Section = (typeof sections)[number];
export type Portal = {
  name: string;
  number: string;
  branch: string;
  location: string;
  gym: string;
  scan: boolean;
  dues: number;
  session: string;
  expires: number;
  pass: null | {
    plan: string | null;
    status: string;
    start: string;
    last: string;
  };
  visits: { in_at: string; out_at: string | null }[];
  receipts: {
    receipt_no: string;
    amount: number;
    method: string;
    created_at: string;
    refunded: number;
  }[];
};
