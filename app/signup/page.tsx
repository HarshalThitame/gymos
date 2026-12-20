import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { gymBase } from "@/server/onboarding";
import Login from "../login/login";

export default async function Signup() {
  const base = gymBase();
  if (
    canonicalHost(await headers(), process.env.APP_ENV === "staging") !==
    "accounts." + base
  )
    notFound();
  return <Login base={base} register />;
}
