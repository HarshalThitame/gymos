import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { resolveHost } from "@/server/access";
import Login from "./login";

export default async function LoginPage() {
  const host = canonicalHost(
    await headers(),
    process.env.APP_ENV === "staging",
  );
  if (!host || !(await resolveHost(host))) notFound();
  return <Login />;
}
