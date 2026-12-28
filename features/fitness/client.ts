import { fitnessAction } from "./schema";
import { dashboardResponse, type Dashboard } from "../dashboard/schema";

export type Home = Extract<Dashboard, { view: "trainer" }>;
export type Member = {
  assignment: string;
  member: string;
  name: string;
  start: string;
  end: string;
};
export type Exercise = { id: string; name: string; instructions: string };
export type Item = { exercise: string; sets: number; reps: number };
export type Plan = {
  id: string;
  revision: number;
  kind: "workout" | "nutrition";
  effective: string;
  published: boolean;
  body: string | null;
  items:
    | (Item & { name: string; instructions: string; position: number })[]
    | null;
};
export type History = {
  plans: Plan[];
  visits: { in: string; out: string | null }[];
  entries: {
    day: string;
    current: boolean;
    own: boolean;
    metric: string;
    unit: string;
    value: number | null;
    revision: number;
    plan: string | null;
    position: number | null;
    reps: number[] | null;
  }[];
  trends: {
    day: string;
    metric: string;
    unit: string;
    value: number;
    delta: number | null;
  }[];
};
export type Note = { id: string; body: string; at: string };
export class AccessLost extends Error {}
export class Unconfirmed extends Error {}
export class Conflict extends Error {}
export type Save = (command: object) => Promise<boolean>;
async function post(payload: object, signal?: AbortSignal) {
  const r = await fetch("/api/access", {
    method: "POST",
    cache: "no-store",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if ([401, 403, 404].includes(r.status))
    throw new AccessLost("Access changed. Refresh or sign in again.");
  if (r.status === 409)
    throw new Conflict(
      "Revision changed or exercise name already exists. Review the latest data before saving.",
    );
  if (r.status >= 500) throw new Unconfirmed();
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Request limit reached. Please wait before refreshing."
        : r.status === 422 || r.status === 400
          ? "Check dates, units and values."
          : "Result unknown. Refresh before trying again.",
    );
  return r.json();
}
export function fitness<T>(
  branch: string,
  command: object,
  signal?: AbortSignal,
): Promise<T> {
  const parsed = fitnessAction.safeParse({
    action: "fitness",
    branch,
    command,
  });
  if (!parsed.success)
    throw Error(
      "Check required fields, ranges and dates. Use a single line for text.",
    );
  return post(parsed.data, signal);
}
export async function dashboard(
  branch: string,
  signal: AbortSignal,
  day?: string,
): Promise<Home> {
  const data = dashboardResponse.parse(
    await post(
      {
        action: "dashboard",
        view: "trainer",
        branch,
        range: day ? { from: day, to: day } : undefined,
      },
      signal,
    ),
  );
  if (data.view !== "trainer" || data.branch !== branch) throw new AccessLost();
  if (!day || (day !== data.today && data.today > day))
    return dashboard(branch, signal, data.today);
  return data;
}
export function problem(e: unknown) {
  return e instanceof Error && e.constructor === Error
    ? e.message
    : "Connection interrupted. Refresh to verify the latest records.";
}
export const lastDay = (end: string) =>
  new Date(Date.parse(end) - 86400000).toISOString().slice(0, 10);
