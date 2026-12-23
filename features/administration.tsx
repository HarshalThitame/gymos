"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Feedback } from "@/components/ui/primitives";

type Entry = { id: string; email: string; role: string; removable?: boolean };
type RecordSet =
  | { people: Entry[]; pending: Entry[]; manage: boolean }
  | { name: string; address: string; currency: string; zone: string; revision: number };

async function post(body: object, signal?: AbortSignal) {
  const response = await fetch("/api/access", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok)
    throw Error(response.status === 409
      ? "This record changed. Refresh before continuing."
      : response.status === 429
        ? "Too many requests. Try again in five minutes."
        : "Check the details, permissions and current subscription.");
  return response.json();
}

function Staff({ branch }: { branch: string }) {
  return <Panel branch={branch} view="staff" />;
}
function Settings({ branch }: { branch: string }) {
  return <Panel branch={branch} view="settings" />;
}
export default function Administration({ view }: { view: "staff" | "settings" }) {
  return view === "staff"
    ? <DeskShell title="Staff" Workspace={Staff} />
    : <DeskShell title="Settings" Workspace={Settings} />;
}
function Panel({ branch, view }: { branch: string; view: "staff" | "settings" }) {
  const [data, setData] = useState<RecordSet>();
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    post({ action: "deskAdmin", branch, command: { op: view } }, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Unable to load this branch. Check your access.");
      });
    return () => controller.abort();
  }, [branch, view]);

  async function submit(op: string, fields: object = {}) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setSecret("");
    try {
      if (op === "invite") {
        const result = await post({ action: "invite", branch, ...fields });
        if (!result.secret) throw Error("Verify your account before inviting staff.");
        setSecret(result.secret);
      }
      const next = await post({
        action: "deskAdmin", branch,
        command: op === "invite" ? { op: "staff" } : { op, ...fields },
      });
      setData(next);
      if (op === "save") setNotice("Gym settings saved.");
      if (op === "cancel") setNotice("Invitation cancelled.");
      if (op === "remove") setNotice("Branch role removed.");
    } catch (e) {
      setError(e instanceof TypeError ? "Connection interrupted. Refresh to check the result." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function row(entry: Entry, pending = false) {
    const label = pending ? "Cancel invitation" : "Remove branch role";
    return (
      <article key={entry.id}>
        <strong className="capitalize">{entry.role}</strong>
        <p>{entry.email}</p>
        {(pending || entry.removable) && (
          <Button disabled={busy} onClick={() => {
            if (window.confirm(label + " for " + entry.email + " (" + entry.role + ")?"))
              void submit(pending ? "cancel" : "remove", { id: entry.id });
          }}>{label}</Button>
        )}
      </article>
    );
  }
  return (
    <div className="grid min-w-0 gap-4" aria-busy={busy}>
      {error && <div role="alert">{error} <Button onClick={() => location.reload()}>Refresh</Button></div>}
      {notice && <div role="status">{notice}</div>}
      {secret && (
        <section className="panel" role="status">
          <h2>Share privately within 24 hours</h2>
          <p>Ask the recipient to sign in and select Accept invitation.</p>
          <p><code>{secret}</code></p>
          <Button onClick={() => setSecret("")}>Hide code</Button>
        </section>
      )}
      {!data && !error && <Feedback state="Loading" />}
      {data && ("people" in data ? (
        <>
          {data.manage && (
            <section className="panel">
              <h2>Invite staff</h2>
              <p>Generate a private code for a verified account.</p>
              <form onSubmit={(event) => {
                event.preventDefault();
                void submit("invite", Object.fromEntries(new FormData(event.currentTarget)));
              }}>
                <label>Email<input type="email" name="email" required maxLength={254} /></label>
                <label>Branch role<select name="role">
                  <option value="reception">Reception</option>
                  <option value="manager">Manager</option>
                </select></label>
                <Button disabled={busy} type="submit" className="primary">Create invitation</Button>
              </form>
              <article>
                <h3>Pending invitations · {data.pending.length}</h3>
                {data.pending.map((entry) => row(entry, true))}
              </article>
            </section>
          )}
          <section className="panel">
            <h2>Branch roles · {data.people.length}</h2>
            <p>Roles apply to this branch. Other roles and outstanding invitations remain separate.</p>
            {data.people.map((entry) => row(entry))}
          </section>
        </>
      ) : (
        <section className="panel">
          <Link className="btn" href="/desk/email">Email settings and delivery</Link>
          <Link className="btn" href="/desk/support">Support and privacy requests</Link>
          <h2>Gym profile</h2>
          <p>{data.zone} · {data.currency} · Saving does not republish the website.</p>
          <form key={data.revision} onSubmit={(event) => {
            event.preventDefault();
            void submit("save", { revision: data.revision, ...Object.fromEntries(new FormData(event.currentTarget)) });
          }}>
            <label>Gym display name<input name="name" required minLength={2} maxLength={80} defaultValue={data.name} /></label>
            <label>Branch address<input name="address" required minLength={5} maxLength={250} defaultValue={data.address} /></label>
            <Button type="submit" disabled={busy} className="primary">Save settings</Button>
          </form>
        </section>
      ))}
    </div>
  );
}
