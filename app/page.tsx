import { headers } from "next/headers";
import { Preview } from "@/components/preview/preview";
import { PublicPage, metadataForSite } from "@/server/website";
async function sample() {
  return (
    process.env.APP_ENV !== "staging" &&
    /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(
      (await headers()).get("host") ?? "",
    )
  );
}
export async function generateMetadata() {
  return (await sample()) ? {} : metadataForSite();
}
export default async function Home() {
  return (await sample()) ? <Preview /> : <PublicPage />;
}
