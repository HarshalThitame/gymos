import { requireGym } from "@/server/portal-host";
import Operations from "@/features/operations/desk";

export default async function Page() {
  await requireGym();
  return <Operations platform={false} email />;
}
