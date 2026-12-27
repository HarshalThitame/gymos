import { notFound } from "next/navigation";
import { requireGym } from "@/server/portal-host";
import { sections } from "@/features/member-portal/schema";
import MemberPortal from "@/features/member-portal/portal";
export const metadata = {
  title: "GYMCREST · Member",
  manifest: "/me/manifest.webmanifest",
  icons: { apple: "/me/icon?size=192" },
};
export const viewport = { themeColor: "#103c39" };
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const current = sections.find((s) => s === section);
  if (!current) notFound();
  await requireGym();
  return <MemberPortal section={current} />;
}
