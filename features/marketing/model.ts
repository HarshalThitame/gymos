import { z } from "zod";
export const plans = [
  {
    name: "Starter",
    monthly: 49900,
    annual: 499900,
    cap: 100,
    detail: "Member records, fees, expenses, reports and manual check-in.",
  },
  {
    name: "Growth",
    monthly: 79900,
    annual: 799900,
    cap: 300,
    detail:
      "Starter plus a gym website, lead tracking, reminders, member app and QR entry.",
  },
  {
    name: "Professional",
    monthly: 149900,
    annual: 1499900,
    cap: 750,
    detail: "All Growth features with a dedicated member limit.",
  },
] as const;
export const callback = z.strictObject({
  channel: z.enum(["demo", "contact"]),
  gym: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+91)?[6-9]\d{9}$/)
    .transform((n) => "+91" + n.slice(-10)),
  needs: z.string().trim().min(5).max(400),
  consent: z.literal(true),
  companyUrl: z.literal(""),
});
export function estimate(
  hours: number,
  rate: number,
  renewals: number,
  fee: number,
  monthly: number,
) {
  if (
    ![hours, rate, renewals, fee, monthly].every(Number.isSafeInteger) ||
    hours < 0 ||
    hours > 744 ||
    rate < 0 ||
    rate > 100000 ||
    renewals < 0 ||
    renewals > 750 ||
    fee < 0 ||
    fee > 100000 ||
    monthly <= 0
  )
    return null;
  const value = (hours * rate + renewals * fee) * 100;
  return {
    value,
    net: value - monthly,
    roi: Math.round(((value - monthly) * 100) / monthly),
  };
}


export type MarketingPlan = {
  name: string;
  monthly: number;
  annual: number;
  cap: number;
  detail: string;
};
const offer = z.strictObject({
  monthly: z.int().positive(),
  annual: z.int().positive(),
  cap: z.int().positive(),
});
export function marketingPlans(data: unknown): MarketingPlan[] {
  const catalog = z.strictObject({ starter: offer, growth: offer, professional: offer }).parse(data);
  return plans.map((plan) => ({
    ...plan,
    ...catalog[plan.name.toLowerCase() as keyof typeof catalog],
  }));
}
