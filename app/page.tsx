import { hosted } from "@/lib/env";
import { Marketing, isMarketing, marketingMeta } from "@/server/marketing";
import { accountsHost, appPreview } from "@/server/onboarding";
import { canonicalHost } from "@/lib/host";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Preview } from "@/components/preview/preview";
import { PublicPage, metadataForSite } from "@/server/website";
async function accountPreview() {
  if (!appPreview()) return false;
  const host = canonicalHost(await headers(), true);
  return host === accountsHost() || (host === process.env.VERCEL_URL && !!host);
}
async function sample() {
  return (
    !hosted() &&
    /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(
      (await headers()).get("host") ?? "",
    )
  );
}
export async function generateMetadata() {
  if (await isMarketing()) return marketingMeta;
  if (await accountPreview()) return { title: "GYMCREST · Owner access" };
  return (await sample()) ? {} : metadataForSite();
}
export default async function Home() {
  if (await isMarketing()) return <Marketing />;
  if (await accountPreview()) redirect("https://" + accountsHost() + "/login");
  return (await sample()) ? <Preview /> : <PublicPage />;
}
