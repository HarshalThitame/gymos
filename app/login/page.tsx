import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import { gymBase } from "@/server/onboarding";
import Login from "./login";

export default async function LoginPage() {
  const h = await headers();
  const host = canonicalHost(h, process.env.APP_ENV === "staging");
  const ctx = host && (await resolveHost(host));
  if (!ctx) notFound();
  const url = new URL(
    (process.env.APP_ENV === "staging" ? "https://" : "http://") +
      h.get("host") +
      "/signup?member=1",
  );
  url.hostname = "accounts." + gymBase();
  return (
    <Login
      memberRegistration={ctx.host.startsWith("@") ? undefined : url.href}
      base={host === "accounts." + gymBase() ? gymBase() : undefined}
    />
  );
}
