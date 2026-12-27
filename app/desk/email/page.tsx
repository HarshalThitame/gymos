import { requireGym } from "@/server/portal-host";
import { OwnerEmail } from "@/features/email-center";

export default async function Page() {
  await requireGym();
  return <OwnerEmail />;
}
