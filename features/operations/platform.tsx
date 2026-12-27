"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PlatformAccount } from "./account";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Layers,
  Headphones,
  Mail,
  ScrollText,
  UsersRound,
} from "lucide-react";
import { ApplicationShell } from "@/components/management/shell";
import { LoadingSkeleton } from "@/components/management/controls";

const items = [
  {
    key: "overview",
    label: "Overview",
    group: "Workspace",
    icon: LayoutDashboard,
    mobile: true,
  },
  { key: "gyms", label: "Gyms", icon: Building2, group: "Workspace" },
  {
    key: "tenants",
    label: "Subscriptions",
    group: "Workspace",
    icon: CreditCard,
    mobile: true,
  },
  {
    key: "catalog",
    label: "Plans & pricing",
    icon: Layers,
    group: "Workspace",
  },
  {
    key: "sales",
    label: "Sales",
    group: "Workspace",
    icon: UsersRound,
  },
  {
    key: "support",
    label: "Support",
    group: "Operations",
    icon: Headphones,
    mobile: true,
  },
  { key: "audit", label: "Audit", group: "Operations", icon: ScrollText },
  { key: "email", label: "Email", group: "Operations", icon: Mail },
] as const;
export type GymFilter = "all" | "suspended" | "trials";
type View = (typeof items)[number]["key"];

export function Platform({
  initialDark,
  children,
}: {
  initialDark: boolean;
  children: (
    view: View,
    denied: () => void,
    navigate: (key: View, ticket?: string, filter?: GymFilter) => void,
    ticket?: string,
    filter?: GymFilter,
  ) => ReactNode;
}) {
  const router = useRouter();
  const account = useSearchParams().get("account") === "1";
  const [count, countFactors] = useState<number | null>(null);
  const [{ active, ticket, filter }, select] = useState<{
    active: View;
    ticket?: string;
    filter?: GymFilter;
  }>({ active: "overview" });
  function navigate(active: View, ticket?: string, filter?: GymFilter) {
    select({ active, ticket, filter });
    requestAnimationFrame(() => {
      document
        .getElementById("workspace-content")
        ?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  const [access, setAccess] = useState<"checking" | "allowed" | "denied">(
    "checking",
  );
  const deny = useCallback(() => setAccess("denied"), []);
  useEffect(() => {
    let pending: AbortController | undefined;
    function verify() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      fetch("/api/access", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "session" }),
      })
        .then(async (response) => {
          if (!response.ok) return false;
          const session = await response.json();
          if (session.state !== "platform") return false;
          if (!controller.signal.aborted)
            countFactors(
              Array.isArray(session.factors) ? session.factors.length : null,
            );
          return true;
        })
        .catch(() => false)
        .then((ok) => {
          if (!controller.signal.aborted) setAccess(ok ? "allowed" : "denied");
        });
    }
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("gymos-session");
    function reset() {
      setAccess("checking");
      verify();
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) reset();
    }
    if (channel) channel.onmessage = reset;
    window.addEventListener("pageshow", restore);
    verify();
    return () => {
      pending?.abort();
      channel?.close();
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  if (access !== "allowed")
    return (
      <div className="management" data-theme={initialDark ? "dark" : "light"}>
        <main className="col-span-full text-center">
          {access === "checking" ? (
            <LoadingSkeleton />
          ) : (
            <>
              <h1>Super Admin</h1>
              <p role="status">
                Access unavailable. Check your account and sign in with MFA.
              </p>
              <Link className="btn primary mt-4" href="/login">
                Account
              </Link>
            </>
          )}
        </main>
      </div>
    );
  return (
    <ApplicationShell<View>
      workspace="Platform"
      active={active}
      items={items}
      identity={{
        role: "Super Admin",
        initials: "SA",
        accountHref: "/admin?account=1",
      }}
      initialDark={initialDark}
      select={(active) => select({ active })}
    >
      <div className="ops">
        {children(active, deny, navigate, ticket, filter)}
        {account && (
          <PlatformAccount
            count={count}
            denied={deny}
            close={() => router.replace("/admin", { scroll: false })}
          />
        )}
      </div>
    </ApplicationShell>
  );
}
