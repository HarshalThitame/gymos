import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import Reports from "@/features/analytics/desk";
export default async function ReportsPage() {
  const host = canonicalHost(
    await headers(),
    process.env.APP_ENV === "staging",
  );
  const context = host && (await resolveHost(host));
  if (!context || context.host.startsWith("@")) notFound();
  return <Reports />;
}
