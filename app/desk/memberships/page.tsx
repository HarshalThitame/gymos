import { hosted } from "@/lib/env";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import Memberships from "@/features/memberships/desk";
export default async function MembershipsPage() {
  const host = canonicalHost(
    await headers(),
    hosted(),
  );
  const context = host && (await resolveHost(host));
  if (!context || context.host.startsWith("@")) notFound();
  return <Memberships />;
}
