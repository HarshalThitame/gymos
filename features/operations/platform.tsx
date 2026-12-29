"use client";

import { ViewMemory, ViewScroll } from "./view-state";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { pushWorkspace, useWorkspaceHistory } from "@/components/ui/workspace-history";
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
  const { params, close } = useWorkspaceHistory();
  const account = params.get("account") === "1";
  const [count, countFactors] = useState<number | null>(null);
  const slug = (key: View) =>
    key === "tenants" ? "subscriptions" : key === "catalog" ? "plans" : key;
  const active =
    items.find((i) => slug(i.key) === params.get("view"))?.key ?? "overview";
  const ticket =
    active === "support" ? (params.get("ticket") ?? undefined) : undefined;
  const preset = params.get("filter");
  const filter =
    preset === "suspended" || preset === "trials" ? preset : undefined;
  const accountParams = new URLSearchParams(params);
  accountParams.set("account", "1");
  function navigate(next: View, ticketId?: string, initial?: GymFilter) {
    const query = new URLSearchParams({ view: slug(next) });
    if (ticketId) query.set("ticket", ticketId);
    if (initial && initial !== "all") query.set("filter", initial);
    if (next !== active || ticketId !== ticket || initial !== filter)
      pushWorkspace("/admin?" + query);
    requestAnimationFrame(() => {
      document
        .getElementById("workspace-content")
        ?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  const [access, setAccess] = useState<
    "checking" | "allowed" | "denied" | "offline"
  >("checking");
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
          if (response.status === 401 || response.status === 403) return false;
          if (!response.ok) throw Error();
          const session = await response.json();
          if (session.state !== "platform") return false;
          if (!controller.signal.aborted)
            countFactors(
              Array.isArray(session.factors) ? session.factors.length : null,
            );
          return true;
        })
        .catch(() => null)
        .then((ok) => {
          if (!controller.signal.aborted)
            setAccess(ok === null ? "offline" : ok ? "allowed" : "denied");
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
          ) : access === "offline" ? (
            <>
              <p role="status">
                Could not verify your session. Check your connection.
              </p>
              <button className="btn" onClick={() => location.reload()}>
                Retry
              </button>
            </>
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
    <ViewMemory>
      <ApplicationShell<View>
        workspace="Platform"
        active={active}
        items={items}
        identity={{
          role: "Super Admin",
          initials: "SA",
          accountHref: "/admin?" + accountParams,
        }}
        initialDark={initialDark}
        select={(key) => navigate(key)}
      >
        <div className="ops">
          <ViewScroll view={active} />
          {children(active, deny, navigate, ticket, filter)}
          {account && (
            <PlatformAccount
              count={count}
              denied={deny}
              close={() => close("account", { account: undefined })}
            />
          )}
        </div>
      </ApplicationShell>
    </ViewMemory>
  );
}
