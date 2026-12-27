"use client";
import { useEffect, useState } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Feedback } from "@/components/ui/primitives";
import { filters, type Inbox, type Lead, type Stage } from "./schema";
import "./leads.css";

const next: Record<Stage, Stage[]> = {
  new: ["new", "contacted", "lost"],
  contacted: ["contacted", "visit", "lost"],
  visit: ["visit", "lost"],
  converted: [],
  lost: [],
};
const date = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
async function request<T = Inbox>(
  branch: string,
  command: object,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch("/api/access", {
    method: "POST",
    cache: "no-store",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "leads", branch, command }),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Check for a changed lead, occupied trial slot or duplicate member. Refresh before retrying."
        : r.status === 422
          ? "Check stage, assignee and future time within one year."
          : r.status === 429
            ? "Too many requests. Try in five minutes."
            : r.status === 400
              ? "Check the note and follow-up details."
              : "Access unavailable. Check your session and plan.",
    );
  return r.json();
}
function Card({
  lead: l,
  staff,
  save,
}: {
  lead: Lead;
  staff: Inbox["staff"];
  save: (fields: {op: string} & Record<string, unknown>) => void;
}) {
  const [stage, set] = useState(l.stage);
  const terminal = !next[stage].length;
  return (
    <article className="panel">
      <div className="row flex-wrap">
        <h2>{l.phone}</h2>
        <strong>{l.stage}</strong>
      </div>
      <p>{l.message}</p>
      <p>
        Enquiry · {date(l.submitted_at)} IST · Contact permission for this
        enquiry only
      </p>
      {l.due_at && (
        <p>
          Follow up by {date(l.due_at)} IST ·{" "}
          {staff.find((s) => s.id === l.assignee)?.label ?? "Reassign staff"}
        </p>
      )}
      {l.trialAt && <p className="trial-time">Trial · {date(l.trialAt)} IST
        {!next[l.stage].length && " · Closed"}</p>}
      {l.stage === "converted" && <p>{l.member ? "Registered in Members" : "No linked registration"}</p>}
      {(l.stage === "contacted" || l.stage === "visit") && (
        <details>
          <summary>{l.trialAt ? "Reschedule trial" : "Book trial"}</summary>
          <form onSubmit={e => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save({op:"book", id:l.id, revision:l.revision, assignee:f.get("staff"),
              at:new Date(f.get("slot") + "+05:30").toISOString()});
          }}>
            <p>Choose a future half-hour slot. This also sets the next follow-up.</p>
            <label>Trial time (IST)<input required name="slot" type="datetime-local" step="1800" /></label>
            <label>Trial host<select required name="staff" defaultValue={l.assignee ?? staff.find(s=>s.me)?.id}>
              {staff.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select></label>
            <Button type="submit" className="primary">Confirm trial</Button>
          </form>
        </details>
      )}
      {l.stage === "visit" && (
        <details>
          <summary>Convert to member</summary>
          <form onSubmit={e => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save({op:"convert", id:l.id, revision:l.revision, number:f.get("number"),
              name:f.get("name"), adult:f.has("adult"), reviewed:f.has("reviewed")});
          }}>
            <p>Create an active member with {l.phone}. Plans and email preferences are separate.</p>
            <label>Member number<input name="number" required maxLength={32} pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]*" /></label>
            <label>Full name<input name="name" required minLength={2} maxLength={100} /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="adult" required />I confirmed this person is 18 or older and wants to join.</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="reviewed" />I checked Members and confirmed a shared phone belongs to a different person.</label>
            <Button type="submit" className="primary">Register member</Button>
          </form>
        </details>
      )}
      {l.stage === "new" && <p>Record contact to book a trial.</p>}
      {l.history && (
        <details>
          <summary>Recent activity</summary>
          {l.history.map((h, i) => (
            <p key={i}>
              {date(h.created_at)} · {h.stage} · {h.note}
            </p>
          ))}
        </details>
      )}
      {!!next[l.stage].length && (
        <details>
          <summary>Record activity</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              save({
                op: "update",
                id: l.id,
                revision: l.revision,
                stage,
                note: f.get("note"),
                ...(!terminal
                  ? {
                      due: new Date(f.get("due") + "+05:30").toISOString(),
                      assignee: f.get("assignee"),
                    }
                  : {}),
              });
            }}
          >
            <label>
              Stage
              <select
                value={stage}
                onChange={(e) => set(e.target.value as Stage)}
              >
                {next[l.stage].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Contact note
              <input name="note" required maxLength={300} />
            </label>
            {!terminal && (
              <>
                <label>
                  Next follow-up (IST)
                  <input name="due" type="datetime-local" required />
                </label>
                <label>
                  Assigned to
                  <select
                    name="assignee"
                    defaultValue={l.assignee ?? staff.find((s) => s.me)?.id}
                    required
                  >
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <Button className="primary" type="submit">
              Save activity
            </Button>
          </form>
        </details>
      )}
    </article>
  );
}
function Workspace({ branch }: { branch: string }) {
  const [query, change] = useState(() => {
    const params = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
    return { filter: params.get("branch") === branch && params.get("filter") === "due" ? "due" : "", skip: 0 };
  });
  const [result, set] = useState<{ data?: Inbox; error?: string }>({});
  const [busy, lock] = useState(false);
  const [notice, notify] = useState("");
  const { data, error } = result;
  useEffect(() => {
    const ctrl = new AbortController();
    request(
      branch,
      { op: "list", skip: query.skip, filter: query.filter || undefined },
      ctrl.signal,
    )
      .then((data) => {
        if (!ctrl.signal.aborted) set({ data });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) set({ error: e.message });
      });
    return () => ctrl.abort();
  }, [branch, query]);
  function load(filter: string, skip = 0) {
    set({});
    notify("");
    change({ filter, skip });
  }
  async function save(fields: {op: string} & Record<string, unknown>) {
    lock(true);
    notify("");
    try {
      if (fields.op !== "update") {
        await request<unknown>(branch, fields);
        load(fields.op === "book" ? "visit" : "converted");
        notify(fields.op === "book" ? "Trial booked." : "Member registered. Find them in Members.");
        return;
      }
      const updated = await request(branch, {
        ...fields,
        skip: query.skip,
        filter: query.filter || undefined,
      });
      set({ data: updated });
      notify("Activity saved.");
    } catch (e) {
      set({
        data,
        error:
          e instanceof TypeError
            ? "Connection lost. Refresh before retrying."
            : (e as Error).message,
      });
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset disabled={busy} className="lead-inbox">
      <div className="panel">
        <h2>Enquiries &amp; trials</h2>
        <p>Record contact, arrange a visit and register the member after their visit.</p>
      <div className="row flex-wrap">
        <label>
          Show leads
          <select value={query.filter} onChange={(e) => load(e.target.value)}>
            <option value="">All stages</option>
            {filters.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <Button onClick={() => load(query.filter, query.skip)}>Refresh</Button>
      </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div role="status">{busy ? "Saving…" : notice}</div>
      {!data && !error && <Feedback state="Loading" />}
      {data && !data.items.length && (
        <p>No matching leads. New website enquiries appear here.</p>
      )}
      {data?.items.slice(0, 25).map((l) => (
        <Card key={l.id + l.revision} lead={l} staff={data.staff} save={save} />
      ))}
      <div className="row">
        {query.skip > 0 && (
          <Button onClick={() => load(query.filter, query.skip - 25)}>
            Previous
          </Button>
        )}
        {data && data.items.length > 25 && (
          <Button onClick={() => load(query.filter, query.skip + 25)}>
            Next
          </Button>
        )}
      </div>
    </fieldset>
  );
}
export default function Leads() {
  return <DeskShell title="Leads" Workspace={Workspace} />;
}
