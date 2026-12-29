"use client";
import { Moon, Sun, LogOut, RefreshCw } from "lucide-react";
import { Brand } from "@/components/crest";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Feedback } from "@/components/ui/primitives";
import { sections, type Section, type Portal } from "./schema";
import Preferences from "./preferences";
import MemberDetails from "./details";
import Scanner from "./scanner";
import "./portal.css";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const time = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
const day = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
const titles = {
  home: "Home",
  fitness: "Fitness",
  pass: "My pass",
  scan: "Check in",
  attendance: "Attendance",
  receipts: "Receipts",
  preferences: "Preferences",
};
function receipt(r: Portal["receipts"][number]) {
  return (
    <li key={r.receipt_no}>
      <span>
        Receipt #{r.receipt_no} · {r.method.toUpperCase()}
        <small>{time(r.created_at)}</small>
      </span>
      <strong>
        {money.format(r.amount / 100)}
        {r.refunded > 0 && (
          <small>Refunded {money.format(r.refunded / 100)}</small>
        )}
      </strong>
    </li>
  );
}
function Pass({ data: d }: { data: Portal }) {
  const p = d.pass;
  return (
    <>
      <section className="digital-pass">
        <div>
          {d.gym} · {d.location}
        </div>
        <h2>{d.name}</h2>
        <div>Member {d.number}</div>
        <hr />
        <div className="row flex-wrap">
          <strong>{p?.plan || "Membership"}</strong>
          <span>{p?.status || "No pass yet"}</span>
        </div>
        {p && (
          <div>
            {day(p.start)} – {day(p.last)}
          </div>
        )}
      </section>
      <Link prefetch={false} className="btn primary" href="/me/scan">
        Scan for check-in
      </Link>
      <section className="panel">
        <h2>Outstanding dues</h2>
        <strong className="text-2xl">{money.format(d.dues / 100)}</strong>
        <h2>Latest receipt</h2>
        {d.receipts[0] ? (
          <ul>{receipt(d.receipts[0])}</ul>
        ) : (
          <p>No receipts yet.</p>
        )}
      </section>
    </>
  );
}
export default function MemberPortal({ section }: { section: Section }) {
  const [dark, theme] = useState(false);
  const [data, show] = useState<Portal>();
  const [error, fail] = useState("");
  const [attempt, reload] = useState(0);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker
        .register("/me/sw.js", { scope: "/me/" })
        .catch(() => {});
  }, []);
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    if (signingOut) return;
    let request: AbortController | undefined;
    let expiry: number | undefined;
    function clear() {
      window.clearTimeout(expiry);
      request?.abort();
      show(undefined);
    }
    async function load() {
      clear();
      if (document.hidden) return;
      if (!navigator.onLine) {
        fail(
          "Offline. Ask the front desk for manual check-in. Nothing is queued.",
        );
        return;
      }
      fail("");
      const ctrl = new AbortController();
      request = ctrl;
      try {
        const r = await fetch("/api/access", {
          method: "POST",
          cache: "no-store",
          signal: ctrl.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "portal" }),
        });
        if (!r.ok)
          throw Error(
            r.status === 429
              ? "Too many requests. Try again in five minutes."
              : "Sign in with a linked membership and an eligible gym plan.",
          );
        const result: Portal = await r.json();
        if (!ctrl.signal.aborted) {
          show(result);
          expiry = window.setTimeout(
            () => {
              clear();
              fail("Pass hidden for privacy. Refresh to continue.");
            },
            Math.min(300000, Math.max(0, result.expires * 1000 - Date.now())),
          );
        }
      } catch (e) {
        if (!ctrl.signal.aborted)
          fail(
            e instanceof TypeError
              ? "Cannot connect. Ask the front desk for help."
              : (e as Error).message,
          );
      }
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) void load();
    }
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("gymos-session");
    if (channel) channel.onmessage = load;
    document.addEventListener("visibilitychange", load);
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restore);
    window.addEventListener("offline", load);
    window.addEventListener("online", load);
    void load();
    return () => {
      window.clearTimeout(expiry);
      request?.abort();
      channel?.close();
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("offline", load);
      window.removeEventListener("online", load);
    };
  }, [attempt, signingOut]);
  async function logout() {
    setSigningOut(true);
    show(undefined);
    try {
      const r = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (!r.ok) throw Error();
      if (typeof BroadcastChannel !== "undefined") {
        const c = new BroadcastChannel("gymos-session");
        c.postMessage("changed");
        c.close();
      }
      location.replace("/login");
    } catch {
      fail("Sign-out unconfirmed. Reconnect and sign out again.");
    }
  }
  return (
    <div className="shell member-app" data-theme={dark ? "dark" : "light"}>
      <main className={section === "home" ? "member-home" : undefined}>
        <div className="member-tools">
          <Brand />
          <Button className="icon" aria-label={dark ? "Light" : "Dark"} onClick={() => theme(!dark)}>
            {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </Button>
          <Button onClick={logout}><LogOut aria-hidden />Sign out</Button>
        </div>
        <h1>{titles[section]}</h1>
        {error ? (
          <section className="panel">
            <p role="alert">{error}</p>
            {section === "preferences" && error.startsWith("Sign in") && (
              <Preferences />
            )}
            <a className="btn" href="/login">
              Sign in
            </a>
            <Button
              onClick={() => {
                setSigningOut(false);
                reload((n) => n + 1);
              }}
            >
              Retry
            </Button>
          </section>
        ) : !data ? (
          <Feedback state="Loading" />
        ) : (
          <>
            {section === "preferences" && <Preferences />}
            {(section === "home" || section === "fitness") && (
              <MemberDetails
                key={data.session + section}
                data={data}
                section={section}
              />
            )}
            {section === "pass" && <Pass data={data} />}
            {section === "scan" && <Scanner data={data} />}
            {section === "attendance" && (
              <section className="panel">
                <h2>Recent visits · IST</h2>
                {data.visits.length ? (
                  <ul>
                    {data.visits.map((v) => (
                      <li key={v.in_at}>
                        <span>
                          In · {time(v.in_at)}
                          <small>
                            {v.out_at
                              ? "Out · " + time(v.out_at)
                              : "Checked in"}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No visits yet. Scan at the front desk.</p>
                )}
              </section>
            )}
            {section === "receipts" && (
              <section className="panel">
                <h2>Outstanding · {money.format(data.dues / 100)}</h2>
                <p>Recent receipts · IST</p>
                {data.receipts.length ? (
                  <ul>{data.receipts.map(receipt)}</ul>
                ) : (
                  <p>
                    No receipts yet. Contact reception for billing questions.
                  </p>
                )}
              </section>
            )}
            <Button onClick={() => reload((n) => n + 1)}><RefreshCw aria-hidden />Refresh</Button>
          </>
        )}
        <nav aria-label="Member">
          {sections.map((s) => (
            <a
              key={s}
              aria-current={section === s ? "page" : undefined}
              href={"/me/" + s}
            >
              {titles[s]}
            </a>
          ))}
        </nav>
      </main>
    </div>
  );
}
