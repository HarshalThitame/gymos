import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { canonicalHost } from "@/lib/host";
import { accountsHost, gymBase } from "@/server/onboarding";
import Login from "../login/login";

export default async function Signup({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const base = gymBase();
  if (
    canonicalHost(await headers(), process.env.APP_ENV === "staging") !==
    accountsHost()
  )
    notFound();
  return (
    <Login
      base={base}
      register
      memberSignup={(await searchParams).member === "1"}
    />
  );
}
