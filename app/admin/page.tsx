import { hosted } from "@/lib/env";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import Operations from "@/features/operations/desk";

export default async function Page() {
  const host = canonicalHost(
    await headers(),
    hosted(),
  );
  if (!host || (await resolveHost(host))?.host !== "@platform") notFound();
  const dark = (await cookies()).get("gymos-theme")?.value === "dark";
  return <Operations platform initialDark={dark} />;
}
