"use client";
import { useEffect, useState } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import Link from "next/link";
import type { DeskBranch } from "@/components/ui/desk-access";
import { Button } from "@/components/ui/primitives";
type Cycle = "monthly" | "annual";
type View = {
  plan: string;
  status: string;
  until: string;
  used: number;
  cap: number;
  id: string | null;
  state: string | null;
  checkout: string | null;
  cycle: Cycle;
  amount: number;
  requested: boolean;
  scheduled: boolean;
  plans: ({ code: string; version: number } & Record<Cycle, number>)[];
  enabled: string[];
};
const price = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2, minimumFractionDigits: 0,
  }).format(value / 100);
async function send(branch: string, command: object) {
  const response = await fetch("/api/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "subscription", branch, command }),
    cache: "no-store",
  });
  if (!response.ok) throw Error(response.status === 429
    ? "Too many requests. Wait five minutes and refresh."
    : response.status === 403 || response.status === 404
      ? "Access unavailable. Check your gym address and sign in again."
      : "Could not confirm the result. Refresh before trying again.");
  return response.json();
}
function Workspace({ branch, access }: { branch: string; access: DeskBranch }) {
  const [view, setView] = useState<View>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Loading subscription…");
  const [cycle, setCycle] = useState<Cycle>("monthly");
  useEffect(() => {
    let active = true;
    send(branch, { op: "read" })
      .then((data) => {
        if (active) {
          setView(data);
          setNotice("");
        }
      })
      .catch(() => {
        if (active)
          setNotice(
            "Could not load billing. Check your connection and sign in again.",
          );
      });
    return () => {
      active = false;
    };
  }, [branch]);
  async function act(command: {
    op: string;
    plan?: string;
    version?: number;
    cycle?: Cycle;
    id?: string | null;
    reason?: string;
  }) {
    setBusy(true);
    try {
      const data = await send(branch, command);
      if (command.op === "export") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob(
            [
              JSON.stringify({
                columns: ["number", "name", "phone", "status"],
                members: data,
              }),
            ],
            { type: "application/json" },
          ),
        );
        a.download = "branch-members.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else setView(data);
      setNotice(
        command.op === "export"
          ? "Member download prepared."
          : "Billing status updated.",
      );
    } catch (error) {
      setView(undefined);
      setNotice(error instanceof TypeError ? "Connection lost. Refresh to check access." : (error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="row flex-wrap">
        <Button disabled={busy} onClick={() => act({ op: "read" })}>
          Refresh
        </Button>
        <span role="status">{busy ? "Checking…" : notice}</span>
      </div>
      {view && (
        <>
          <section className="panel">
            <h2 className="capitalize text-xl font-bold">
              {view.plan} · {view.status.replace("_", " ")}
            </h2>
            <p>
              {view.used} active members across the gym {view.cap > 0 && `of ${view.cap}`} ·
              Plan end{" "}
              {new Date(view.until).toLocaleString("en-IN", {
                dateStyle: "medium", timeStyle: "short",
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST
            </p>
            {view.cap > 0 && view.used > view.cap && (
              <p>
                Existing members are retained. Archive members before adding
                more.
              </p>
            )}
            {view.cap === 0 && <p>Member operations are restricted. You can still export your branch directory and contact support.</p>}
            <Link className="btn" href="/desk/support">Contact support</Link>
          </section>
          <section className="panel">
            <h2 className="font-bold">Member export · {access.code}</h2>
            <p>JSON includes active and archived members in this branch only. Keep the file private. It contains names, phone numbers, member numbers and status.</p>
            <Button className="primary" disabled={busy} onClick={() => act({ op: "export" })}>
              Download branch members
            </Button>
          </section>
          <section className="card">
            <h2>Razorpay test billing</h2>
            <p>
              Test mode only. No live payments. Staging checks run every 15 minutes and may be delayed. Refresh to check provider
              confirmation.
            </p>
            {view.status === "review" ? (
              <p>
                Payment under review. Contact GYMCREST support before retrying.
              </p>
            ) : view.state ? (
              <>
                <strong>
                  {price(view.amount)} · {view.cycle}
                </strong>
                {view.checkout ? (
                  <p>
                    <a
                      className="btn primary"
                      href={view.checkout}
                      rel="noreferrer"
                    >
                      Continue to Razorpay
                    </a>
                  </p>
                ) : view.state !== "running" ? (
                  <p>
                    Preparing secure checkout. No further request is needed.
                  </p>
                ) : view.requested ? (
                  <p>
                    {view.scheduled
                      ? "Razorpay received your request to cancel at cycle end."
                      : "Waiting for cancellation confirmation."}
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void act({
                        op: "cancel",
                        id: view.id,
                        reason: String(
                          new FormData(e.currentTarget).get("reason"),
                        ),
                      });
                    }}
                  >
                    <label>
                      Cancellation reason
                      <input required name="reason" maxLength={160} />
                    </label>
                    <Button disabled={busy} type="submit">
                      Cancel at cycle end
                    </Button>
                  </form>
                )}
                <p>
                  To change plans, cancel renewal and choose a new plan when the
                  paid period ends.
                </p>
              </>
            ) : view.status === "active" || view.status === "past_due" ? (
              <p>Choose a new plan after your paid period ends.</p>
            ) : (
              <>
                <label className="field">
                  Billing cycle
                  <select
                    value={cycle}
                    onChange={(e) => setCycle(e.target.value as Cycle)}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </label>
                <p>
                  Renews for up to{" "}
                  {cycle === "monthly" ? "60 months" : "5 years"} unless
                  cancelled. Verified payment replaces trial access immediately.
                </p>
                {!view.enabled.length && (
                  <p>
                    Checkout is unavailable until test billing is configured.
                  </p>
                )}
                {view.plans.map((p) => (
                  <article key={p.code} className="row flex-wrap">
                    <strong>
                      {p.code} · {price(p[cycle])}
                    </strong>
                    <Button
                      disabled={
                        busy || !view.enabled.includes(p.code + "_" + cycle)
                      }
                      onClick={() =>
                        act({ op: "checkout", plan: p.code, version: p.version, cycle })
                      }
                    >
                      Choose {p.code}
                    </Button>
                  </article>
                ))}
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
export default function Subscription() {
  return <DeskShell title="Subscription" Workspace={Workspace} />;
}
