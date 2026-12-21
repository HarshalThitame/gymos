import { PublicPage, metadataForSite } from "@/server/website";
export const generateMetadata = metadataForSite;
export default function Page() {
  return <PublicPage section="trainers" />;
}
