import { z } from "zod";
import { dashboardResponse } from "../dashboard/schema";
import { stages } from "./schema";

export function period(length: number, now = new Date()) {
  const to = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(now);
  return { from: shift(to, 1 - length), to };
}
function shift(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
}
export function readPlatform(value: unknown, range: ReturnType<typeof period>) {
  const result = dashboardResponse.parse(value);
  if (
    result.view !== "platform" ||
    result.zone !== "Asia/Kolkata" ||
    result.from !== range.from ||
    result.to !== range.to ||
    result.days.at(-1)?.day !== range.to ||
    result.days.some(({ day }, i) => day !== shift(range.from, i)) ||
    result.days.reduce((n, d) => n + d.registrations, 0) !==
      result.metrics.registrations
  )
    throw Error("Invalid daily data");
  return result;
}
const aggregate = z.partialRecord(z.enum(stages), z.int().nonnegative());
export function readSales(value: unknown) {
  const { summary, rows } = z
    .object({
      summary: aggregate.nullable().optional(),
      rows: z.array(z.unknown()),
    })
    .parse(value);
  if (summary === null && rows.length === 0) return [];
  if (!summary || !Object.keys(summary).length) return null;
  return stages.map((stage) => ({ stage, count: summary[stage] ?? 0 }));
}
export function readTickets(value: unknown) {
  return z
    .object({
      rows: z.array(
        z.object({
          id: z.uuid(),
          slug: z.string(),
          subject: z.string(),
          closed: z.boolean(),
        }),
      ),
    })
    .parse(value)
    .rows.slice(0, 3);
}
