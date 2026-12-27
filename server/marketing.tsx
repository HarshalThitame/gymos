import { hosted } from "@/lib/env";
import "server-only";
import { runtimePool } from "./access";
import { marketingPlans, plans, type MarketingPlan } from "@/features/marketing/model";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { gymBase, accountsHost, appPreview } from "./onboarding";
import Site, { type Section } from "@/features/marketing/site";

export function marketingHost(host?: string) {
  return !!host && !appPreview() && (host === "www." + gymBase() ||
    (process.env.APP_ENV === "production" && host === gymBase()));
}
export async function isMarketing() {
  return marketingHost(
    canonicalHost(await headers(), hosted()),
  );
}
export const marketingMeta = {
  title: "GYMCREST · Gym management software for India",
  description:
    "Manage memberships, collections, check-ins and renewals in one gym workspace.",
};
export async function Marketing({ section = "home" }: { section?: Section }) {
  if (!(await isMarketing())) notFound();
  const port = (await headers()).get("host")?.split(":")[1];
  const origin =
    (hosted() ? "https://" : "http://") +
    accountsHost() +
    (port ? ":" + port : "");
  let offers: MarketingPlan[] = [];
  if (["home", "roi", "pricing"].includes(section)) {
    try {
      const sql = runtimePool();
      if (!sql) throw Error("Catalog unavailable");
      offers = await sql.begin(async (tx) => {
        await tx`select set_config('gymos.host','@marketing',true)`;
        const [row] = await tx`select gymos.public_catalog() offers`;
        return marketingPlans(row?.offers);
      });
    } catch {
      // Keep the offline demo usable without advertising stale prices on hosted pages.
      if (!process.env.VERCEL_ENV && !hosted())
        offers = [...plans];
    }
  }
  return <Site plans={offers} section={section} signup={origin + "/signup"} />;
}
