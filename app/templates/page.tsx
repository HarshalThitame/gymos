import { Marketing, marketingMeta } from "@/server/marketing";
export const metadata = marketingMeta;
export default function Page() {
  return <Marketing section="templates" />;
}
