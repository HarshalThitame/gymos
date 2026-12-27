import { hosted } from "@/lib/env";
import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "./access";
export async function requireGym() {
  const host = canonicalHost(
    await headers(),
    hosted(),
  );
  const ctx = host && (await resolveHost(host));
  if (!ctx || ctx.host.startsWith("@")) notFound();
}
