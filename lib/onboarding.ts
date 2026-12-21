import { z } from "zod";

const reserved = new Set([
  "admin",
  "demo",
  "www",
  "api",
  "accounts",
  "app",
  "auth",
  "support",
  "mail",
  "static",
  "status",
  "billing",
]);
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z][a-z0-9-]{1,38}[a-z0-9]$/)
  .refine((value) => !reserved.has(value));
const label = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !s.split("").some((c) => c.charCodeAt(0) < 32));
const revision = z.number().int().nonnegative();
export const setupActions = [
  z.strictObject({
    action: z.literal("details"),
    name: label(2, 80),
    slug: slugSchema,
    branch: label(2, 60),
    address: label(5, 250),
    revision,
  }),
  z.strictObject({ action: z.literal("activate"), plan: z.uuid(), revision }),
  z.strictObject({
    action: z.literal("brand"),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    logo: z
      .string()
      .max(350000)
      .regex(/^[a-zA-Z0-9+/]+=*$/)
      .optional(),
    revision,
  }),
] as const;
export type Setup = {
  step: "details" | "plan" | "brand" | "workspace" | "expired";
  revision: number;
  name: string;
  branch: string;
  address: string;
  slug: string;
  plans: {
    id: string;
    code: string;
    monthly: number;
    annual: number;
    cap: number;
  }[];
  plan: string;
  cap: number;
  domain: string;
  accent: string | null;
  logo: string | null;
  expires: string;
  paid?: boolean;
};
