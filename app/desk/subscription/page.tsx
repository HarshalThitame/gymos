import { requireGym } from "@/server/portal-host";
import Subscription from "@/features/subscriptions/desk";
export default async function Page() {
  await requireGym();
  return <Subscription />;
}
