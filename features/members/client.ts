import { deskFetch } from "@/components/ui/desk-navigation";
import type { Directory, Report } from "./schema";
export async function request(
  branch: string,
  command: object,
  signal?: AbortSignal,
) {
  const response = await deskFetch({
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action: "members", branch, command }),
  });
  if (!response.ok) {
    if (response.status === 409)
      throw Error("The record or preview changed. Refresh and try again.");
    if (response.status === 429)
      throw Error("Too many requests. Try again in five minutes.");
    if (response.status === 422) throw Error((await response.json()).error);
    if (response.status === 400)
      throw Error("Check the member number, name and phone format.");
    throw Error("Access unavailable. Check your sign-in, branch and trial.");
  }
  return response;
}
export async function list(
  branch: string,
  command: object,
  signal?: AbortSignal,
): Promise<Directory> {
  return (await request(branch, { op: "list", ...command }, signal)).json();
}
export async function change(branch: string, command: object): Promise<Report> {
  return (await request(branch, command)).json();
}
export function message(e: unknown) {
  return e instanceof TypeError
    ? "Cannot connect. Check your network and retry."
    : e instanceof Error
      ? e.message
      : "Request failed.";
}
