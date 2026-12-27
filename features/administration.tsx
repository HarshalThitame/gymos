"use client";
import { Assignments, HoursEditor, type Hours } from "./branch-controls";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Feedback } from "@/components/ui/primitives";

type Entry = { id: string; email: string; role: string; removable?: boolean };
type RecordSet =
  | { people: Entry[]; pending: Entry[]; manage: boolean }
  | {
      name: string;
      address: string;
      currency: string;
      zone: string;
      revision: number;
    };

async function post(body: object, signal?: AbortSignal) {
  const response = await fetch("/api/access", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (
    !response.ok &&
    "action" in body &&
    body.action === "fitness" &&
    response.status === 403
  )
    throw Error(
      "Check the active member number, branch permission and coaching plan.",
    );
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "This record changed. Refresh before continuing."
        : response.status === 422
          ? "Check the dates. Start today or later in the branch time zone."
          : response.status === 429
            ? "Too many requests. Try again in five minutes."
            : "Check the details, permissions and current subscription.",
    );
  return response.json();
}

function Staff({ branch }: { branch: string }) {
  return <Panel branch={branch} view="staff" />;
}
function Settings({ branch }: { branch: string }) {
  return <Panel branch={branch} view="settings" />;
}
export default function Administration({
  view,
}: {
  view: "staff" | "settings";
}) {
  return view === "staff" ? (
    <DeskShell title="Staff" Workspace={Staff} />
  ) : (
    <DeskShell title="Settings" Workspace={Settings} />
  );
}
function Panel({
  branch,
  view,
}: {
  branch: string;
  view: "staff" | "settings";
}) {
  const [hours, setHours] = useState<Hours>();
  const [data, setData] = useState<RecordSet>();
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    post(
      { action: "deskAdmin", branch, command: { op: view } },
      controller.signal,
    )
      .then(async (value: RecordSet) => {
        if (controller.signal.aborted) return;
        if (!("people" in value) || !value.manage) {
          const current: Hours = await post(
            { action: "deskAdmin", branch, command: { op: "hours" } },
            controller.signal,
          );
          if (controller.signal.aborted) return;
          if ("revision" in value && current.revision !== value.revision) {
            setError(
              "Branch changed while loading. Refresh to see the latest settings.",
            );
            return;
          }
          setHours(current);
        }
        setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Unable to load this branch. Check your access.");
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
        if (!result.secret)
          throw Error("Verify your account before inviting staff.");
        setSecret(result.secret);
      }
      const next = await post({
        action: "deskAdmin",
        branch,
        command: op === "invite" ? { op: "staff" } : { op, ...fields },
      });
      if (op === "saveHours") {
        setHours(next);
        setData((old) =>
          old && "revision" in old ? { ...old, revision: next.revision } : old,
        );
        setNotice("Working hours saved.");
      } else setData(next);
      if (op === "save")
        setHours((old) => (old ? { ...old, revision: next.revision } : old));
      if (op === "save") setNotice("Gym settings saved.");
      if (op === "cancel") setNotice("Invitation cancelled.");
      if (op === "remove") setNotice("Branch role removed.");
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Connection interrupted. Refresh to check the result."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  const trainers =
    data && "people" in data
      ? data.people.filter((p) => p.role === "trainer")
      : [];
  function row(entry: Entry, pending = false) {
    const label = pending ? "Cancel invitation" : "Remove branch role";
    return (
      <article className="gc-person" key={entry.id}>
        <strong className="capitalize">{entry.role}</strong>
        <p>{entry.email}</p>
        {(pending || entry.removable) && (
          <Button
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  label + " for " + entry.email + " (" + entry.role + ")?",
                )
              )
                void submit(pending ? "cancel" : "remove", { id: entry.id });
            }}
          >
            {label}
          </Button>
        )}
      </article>
    );
  }
  return (
    <div className="gc-admin grid min-w-0 gap-4" aria-busy={busy}>
      {error && (
        <div role="alert">
          {error} <Button onClick={() => location.reload()}>Refresh</Button>
        </div>
      )}
      {notice && <div role="status">{notice}</div>}
      {secret && (
        <section className="panel" role="status">
          <h2>Share privately within 24 hours</h2>
          <p>Ask the recipient to sign in and select Accept invitation.</p>
          <p>
            <code>{secret}</code>
          </p>
          <Button onClick={() => setSecret("")}>Hide code</Button>
        </section>
      )}
      {!data && !error && <Feedback state="Loading" />}
      {data &&
        ("people" in data ? (
          <>
            <div className="panel gc-banner">
              <strong>Branch roles · {data.people.length}</strong>
              <span>
                Trainers · {trainers.length}
                {data.manage
                  ? " · Pending invites · " + data.pending.length
                  : ""}
              </span>
            </div>
            {data.manage && (
              <section className="panel">
                <h2>Invite staff</h2>
                <p>
                  Generate a private code for a verified account. Trainer
                  invitations require Growth or Professional.
                </p>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submit(
                      "invite",
                      Object.fromEntries(new FormData(event.currentTarget)),
                    );
                  }}
                >
                  <label>
                    Email
                    <input type="email" name="email" required maxLength={254} />
                  </label>
                  <label>
                    Branch role
                    <select name="role">
                      <option value="reception">Reception</option>
                      <option value="manager">Manager</option>
                      <option value="trainer">Trainer</option>
                    </select>
                  </label>
                  <Button disabled={busy} type="submit" className="primary">
                    Create invitation
                  </Button>
                </form>
                <article>
                  <h3>Pending invitations · {data.pending.length}</h3>
                  {!data.pending.length && <p>No pending invitations.</p>}
                  {data.pending.map((entry) => row(entry, true))}
                </article>
              </section>
            )}
            <section className="panel">
              <h2>Branch roles</h2>
              <p>
                Roles apply to this branch. Other roles and outstanding
                invitations remain separate.
              </p>
              {data.people.map((entry) => row(entry))}
            </section>
            <Assignments
              key={data.people.map((p) => p.id).join(",")}
              trainers={trainers}
              request={(command) =>
                post({ action: "fitness", branch, command })
              }
            />
          </>
        ) : (
          <section className="panel">
            <div className="panel gc-banner">
              <strong>Gym profile</strong>
              <span>
                {data.zone} · {data.currency}
              </span>
            </div>
            <h2 className="mt-4">Profile settings</h2>
            <p>
              The display name applies to the whole gym. Address and hours apply
              to this branch. Saving does not republish the website.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit("save", {
                  revision: data.revision,
                  expectedName: data.name,
                  ...Object.fromEntries(new FormData(event.currentTarget)),
                });
              }}
            >
              <label>
                Gym display name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  defaultValue={data.name}
                />
              </label>
              <label>
                Branch address
                <input
                  name="address"
                  required
                  minLength={5}
                  maxLength={250}
                  defaultValue={data.address ?? ""}
                />
              </label>
              <Button type="submit" disabled={busy} className="primary">
                Save settings
              </Button>
            </form>
          </section>
        ))}
      {hours && (
        <HoursEditor
          hours={hours}
          busy={busy}
          save={(days) =>
            void submit("saveHours", { days, revision: hours.revision })
          }
        />
      )}
      {data && "revision" in data && (
        <div className="row flex-wrap">
          <Link className="btn" href="/desk/email">
            Email settings and delivery
          </Link>
          <Link className="btn" href="/desk/support">
            Support and privacy requests
          </Link>
        </div>
      )}
    </div>
  );
}
