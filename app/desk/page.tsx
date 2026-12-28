import { hosted } from "@/lib/env";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import { Overview } from "@/features/analytics/desk";
import Administration from "@/features/administration";

export default async function Desk({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const host = canonicalHost(await headers(), hosted());
  const context = host && (await resolveHost(host));
  if (!context || context.host.startsWith("@")) notFound();
  const { view } = await searchParams;
  if (view === "staff" || view === "settings")
    return <Administration key={view} view={view} />;
  if (view === "front-desk") return <Overview frontDesk />;
  if (view && view !== "overview") notFound();
  return <Overview />;
}
