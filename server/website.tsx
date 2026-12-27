import { hosted } from "@/lib/env";
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "./access";
import { content } from "@/features/website-builder/schema";
import { Showcase } from "@/features/website-builder/showcase";
const load = cache(async () => {
  const host = canonicalHost(
    await headers(),
    hosted(),
  );
  const ctx = host && (await resolveHost(host));
  if (!ctx || ctx.host.startsWith("@")) notFound();
  const [row] = await ctx.sql`select gymos.published_site(${ctx.host}) as site`;
  if (!row?.site) notFound();
  return {
    site: content.parse(row.site.content),
    revision: Number(row.site.revision),
  };
});
export async function metadataForSite() {
  const { site } = await load();
  return { title: site.name, description: site.description };
}
export async function PublicPage({ section = "" }: { section?: string }) {
  const data = await load();
  return (
    <main className="public-gym">
      <Showcase {...data} section={section} />
    </main>
  );
}
