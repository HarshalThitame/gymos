import { Marketing, isMarketing, marketingMeta } from "@/server/marketing";
import { PublicPage, metadataForSite } from "@/server/website";
export async function generateMetadata() {
  return (await isMarketing()) ? marketingMeta : metadataForSite();
}
export default async function Page() {
  if (await isMarketing()) return <Marketing section="contact" />;
  return <PublicPage section="contact" />;
}
