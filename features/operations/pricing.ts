import { operationsAction } from "./schema";

export type Terms = {
  monthly: number;
  annual: number;
  cap: number;
  graceDays: number;
};
export type Plan = Terms & {
  id: string;
  code: string;
  revision: number;
  available: boolean;
};
export const fields = ["monthly", "annual", "cap", "graceDays"] as const;
export const labels = {
  monthly: "Monthly price",
  annual: "Annual price",
  cap: "Member limit",
  graceDays: "Grace period",
};
export const inr = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);

function paise(raw: string) {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)) return NaN;
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function revision(
  plan: Plan,
  values: Record<keyof Terms, string>,
  reason: string,
) {
  if (
    !plan.available ||
    !["starter", "growth", "professional"].includes(plan.code)
  )
    return;
  const integer = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : NaN);
  const command = {
    tab: "catalog" as const,
    op: "revisePlan" as const,
    id: plan.id,
    revision: plan.revision,
    monthly: paise(values.monthly),
    annual: paise(values.annual),
    cap: integer(values.cap),
    graceDays: integer(values.graceDays),
    reason: reason.trim(),
  };
  if (fields.every((k) => plan[k] === command[k])) return;
  if (operationsAction.safeParse({ action: "operations", command }).success)
    return command;
}
