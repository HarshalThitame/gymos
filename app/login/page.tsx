import { hosted } from "@/lib/env";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import { accountsHost, gymBase } from "@/server/onboarding";
import Login from "./login";

export default async function LoginPage() {
  const h = await headers();
  const host = canonicalHost(h, hosted());
  const ctx = host && (await resolveHost(host));
  if (!ctx) notFound();
  const url = new URL(
    (hosted() ? "https://" : "http://") +
      h.get("host") +
      "/signup?member=1",
  );
  url.hostname = accountsHost();
  return (
    <Login
      memberRegistration={ctx.host.startsWith("@") ? undefined : url.href}
      base={host === accountsHost() ? gymBase() : undefined}
    />
  );
}
