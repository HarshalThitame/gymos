import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import Finance from "@/features/finance/desk";
export default async function FinancePage() {
  const host = canonicalHost(
    await headers(),
    process.env.APP_ENV === "staging",
  );
  const context = host && (await resolveHost(host));
  if (!context || context.host.startsWith("@")) notFound();
  return <Finance />;
}
