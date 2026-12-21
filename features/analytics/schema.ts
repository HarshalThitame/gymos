import { z } from "zod";

const date = z.iso.date().regex(/^20\d\d-/);
export const range = z
  .strictObject({ from: date, to: date })
  .refine(
    ({ from, to }) =>
      from <= to && Date.parse(to) - Date.parse(from) < 92 * 86400000,
  );
export const reportAction = z.strictObject({
  action: z.literal("reports"),
  branch: z.uuid(),
  range: range.optional(),
});

export const metrics = {
  net: "Net collections",
  visits: "Check-ins",
  renewals: "Renewal starts",
  expenses: "Expenses",
  gross: "Gross receipts",
  refunds: "Refunds",
  sales: "Invoiced sales",
};
export type Metric = keyof typeof metrics;
export const keys = Object.keys(metrics) as Metric[];
type Values = Record<Metric, number>;
export type Report = {
  zone: string;
  today: string;
  eligible: number;
  ending: number;
  dues: number;
  days: (Values & { day: string })[];
};
export function totals(days: Report["days"]) {
  return Object.fromEntries(
    keys.map((key) => [key, days.reduce((sum, d) => sum + d[key], 0)]),
  ) as Values;
}
