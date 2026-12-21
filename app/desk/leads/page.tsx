import { requireGym } from "@/server/portal-host";
import Leads from "@/features/crm/desk";
export default async function Page() {
  await requireGym();
  return <Leads />;
}
