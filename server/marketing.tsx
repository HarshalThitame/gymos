import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { gymBase, accountsHost, appPreview } from "./onboarding";
import Site, { type Section } from "@/features/marketing/site";

export function marketingHost(host?: string) {
  return !!host && !appPreview() && host === "www." + gymBase();
}
export async function isMarketing() {
  return marketingHost(
    canonicalHost(await headers(), process.env.APP_ENV === "staging"),
  );
}
export const marketingMeta = {
  title: "GYMOS · Gym management software for India",
  description:
    "Manage memberships, collections, check-ins and renewals in one gym workspace.",
};
export async function Marketing({ section = "home" }: { section?: Section }) {
  if (!(await isMarketing())) notFound();
  const port = (await headers()).get("host")?.split(":")[1];
  const origin =
    (process.env.APP_ENV === "staging" ? "https://" : "http://") +
    accountsHost() +
    (port ? ":" + port : "");
  return <Site section={section} signup={origin + "/signup"} />;
}
