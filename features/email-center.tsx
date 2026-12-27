"use client";

import { DeskShell } from "@/components/ui/desk-shell";
import { MailMonitor } from "./operations/monitor";
import { PageHeader, LoadingSkeleton } from "@/components/management/controls";
import { useEffect, useState } from "react";

type Audience = "member" | "owner" | "platform";
type Command = { op: "read" } | { op: "reply" | "consent"; enabled: boolean };
export type Snapshot = {
  session: string;
  enabled: boolean;
  blocked: boolean;
  account: string;
  reply: string | null;
  started: string | null;
  completed: string | null;
  expired: boolean;
  incident: boolean;
  checked: string | null;
  capacity?: {
    status: "paused" | "ready" | "low" | "expired" | "exhausted";
    daily_cap: number;
    monthly_cap: number;
    day_used: number;
    month_used: number;
    expires_at: string | null;
  };
  queued: number;
  due: number;
  sending: number;
  stale: number;
  uncertain: number;
  usage: number;
  delivered: number;
  failed: number;
  outcomes: Record<string, number>;
  history: { kind: string; status: string; created_at: string; attempt: number }[];
};

class AccessDenied extends Error {}

async function request(audience: Audience, command: Command, session?: string, signal?: AbortSignal): Promise<Snapshot> {
  const response = await fetch("/api/access", {
    method: "POST", cache: "no-store", signal,
    headers: { "Content-Type": "application/json", ...(session ? { "X-Member-Session": session } : {}) },
    body: JSON.stringify({ action: "emailCenter", audience, command }),
  });
  if (response.status === 403 || response.status === 401) throw new AccessDenied("Access denied. Check your account and sign in again.");
  if (!response.ok) throw new Error(response.status === 422
    ? "Delivery unavailable. Check your plan and verified address."
    : "Could not confirm your settings. Refresh before trying again.");
  return response.json();
}

const date = (value: string | null) => value ? new Date(value).toLocaleString("en-IN") : "No run recorded";

function OwnerWorkspace() {
  return <EmailCenter audience="owner" />;
}

export function OwnerEmail() {
  return <DeskShell title="Email" Workspace={OwnerWorkspace} />;
}

export default function EmailCenter({ audience, onDenied }: { audience: Audience; onDenied?: () => void }) {
  const [data, set] = useState<Snapshot>();
  const [error, fail] = useState("");
  const [busy, lock] = useState(true);
  const [saved, notify] = useState(false);
  const member = audience === "member";
  const owner = audience === "owner";
  useEffect(() => {
    const ctrl = new AbortController();
    request(audience, { op: "read" }, undefined, ctrl.signal)
      .then(set)
      .catch(error => {
        if (ctrl.signal.aborted) return;
        if (error instanceof AccessDenied) onDenied?.();
        fail("Email settings unavailable. Check access and refresh.");
      })
      .finally(() => { if (!ctrl.signal.aborted) lock(false); });
    return () => ctrl.abort();
  }, [audience, onDenied]);

  async function update(command: Command) {
    if (busy) return;
    lock(true);
    fail("");
    notify(false);
    try {
      set(await request(audience, command, data?.session));
      notify(command.op !== "read");
    } catch (e) {
      if (e instanceof AccessDenied) onDenied?.();
      set(undefined);
      fail(e instanceof TypeError ? "Connection lost. Refresh to check your settings." : (e as Error).message);
    } finally {
      lock(false);
    }
  }

  if (audience === "platform") return (
    <section className="grid min-w-0 gap-4" aria-label="Email" aria-busy={busy}>
      <PageHeader title="Email across all gyms">
        <button className="btn" disabled={busy} onClick={() => update({ op: "read" })}>Refresh email</button>
      </PageHeader>
      {busy && <LoadingSkeleton />}
      {error && <p role="alert">Email monitoring unavailable. Refresh to try again.</p>}
      {!busy && data && <MailMonitor data={data} />}
    </section>
  );

  return (
    <section className={member ? "panel" : "my-6 grid min-w-0 gap-4"} aria-label="Email" aria-busy={busy}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{member ? "Payment reminders" : owner ? "Gym email" : "Email across all gyms"}</h2>
        {(!member || error) && <button className="btn" disabled={busy} onClick={() => update({ op: "read" })}>Refresh email</button>}
      </div>
      <div role="status">{busy ? "Updating email settings…" : saved ? "Email settings saved." : ""}</div>
      {error && <p role="alert">{error}</p>}
      {data && (member || owner) && (
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <article className={owner ? "panel grid min-w-0 content-start gap-3 [overflow-wrap:anywhere]" : "grid min-w-0 content-start gap-3"}>
            {owner && <h3 className="font-bold">Your gym subscription trial</h3>}
            <p>{member ? "Email me on the due date and 3 and 7 days later if a balance remains." : "Email me 7, 3 and 1 days before the gym trial ends."}</p>
            <p>Optional · {data.enabled ? "On" : "Off"}. Receipts and account emails are unaffected.</p>
            {data.blocked && <p>Delivery is suspended.</p>}
            <button className="btn" disabled={busy || (data.blocked && !data.enabled)}
              onClick={() => update({ op: "consent", enabled: !data.enabled })}>
              {data.enabled ? "Unsubscribe from" : "Allow"} {member ? "payment" : "trial"} reminders
            </button>
          </article>
          {owner && <article className="panel grid min-w-0 content-start gap-3 [overflow-wrap:anywhere]">
            <h3 className="font-bold">Verified Reply-To</h3>
            <p>Current mailbox · {data.reply ?? "Off"}</p>
            <p>Using your verified address shares it with recipients of gym emails across all branches.</p>
            {data.reply !== data.account && <button className="btn" disabled={busy}
              onClick={() => update({ op: "reply", enabled: true })}>Use {data.account}</button>}
            {data.reply && <button className="btn" disabled={busy}
              onClick={() => update({ op: "reply", enabled: false })}>Remove Reply-To</button>}
          </article>}
        </div>
      )}
      {data && !member && <>
        <article className="panel grid gap-3">
          <h3 className="text-lg font-bold">Queue health</h3>
          <p>Includes assigned branches and your gym notices. Queued messages are waiting to send.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {([["Queued",data.queued],["Due now",data.due],["Sending",data.sending],["Expired leases",data.stale],["Uncertain",data.uncertain]] as const).map(([label,n]) =>
              <div className="metric" key={label}><strong className="block">{n}</strong>{label}</div>)}
          </div>
        </article>
        <article className="panel grid gap-3">
          <h3 className="text-lg font-bold">Delivery · Jobs created in the last 30 days</h3>
          <p>Provider acceptance does not confirm delivery. Uncertain messages need review before any resend.</p>
          <p>{data.usage} accepted by provider · {data.delivered} delivered · {data.failed} failed or blocked</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(data.outcomes).map(([state,n]) => <span className="rounded-lg bg-background px-3 py-2 capitalize" key={state}>{state} · {n}</span>)}
            {!Object.keys(data.outcomes).length && "No email activity yet."}
          </div>
        </article>
        {owner && <article className="panel">
          <h3 className="text-lg font-bold">Delivery history · Latest 25</h3>
          <p>Assigned branches and your own gym notices. Times are local to this device.</p>
          {!data.history.length && <p>No messages yet.</p>}
          <ol>{data.history.map((row,i) =>
            <li className="mt-3 flex flex-wrap justify-between gap-2 border-t pt-3" key={i}>
              <span className="font-bold capitalize">{row.kind.replaceAll("_"," ")}</span>
              <time dateTime={row.created_at}>{date(row.created_at)}</time>
              <span className="capitalize">{row.status} · Attempts {row.attempt}</span>
            </li>)}</ol>
        </article>}
      </>}
    </section>
  );
}
