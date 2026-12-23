"use client";

import EmailCenter from "@/features/email-center";
import Link from "next/link";
import { useState, useEffect, type FormEvent } from "react";
import { stages, operationsAction } from "./schema";
import "./desk.css";

const tabs = {
  tenants: "Subscriptions",
  sales: "Sales",
  support: "Support",
  audit: "Audit",
};
type Tab = keyof typeof tabs;
type Target = { id: string; revision: number };
type Gym = Target & {
  slug: string;
  active: boolean;
  code: string;
  status: string;
  cycle: string;
  trial_end: string;
  paid_until: string;
};
type Lead = Target & {
  gym: string;
  city: string;
  contact: string;
  stage: (typeof stages)[number];
  source: string;
  website: string;
  requirements: string;
  followup_at: string;
  history: { stage: string; outcome: string; occurred_at: string }[] | null;
};
type Ticket = Target & {
  slug: string;
  subject: string;
  closed: boolean;
  messages: { staff: boolean; body: string; sent_at: string }[];
};
type Audit = {
  actor: string;
  action: string;
  target: string;
  reason: string;
  created_at: string;
};
type Data = {
  summary: Record<string, number> | null;
  rows: (Gym | Lead | Ticket | Audit)[];
};
const date = (iso: string) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
async function request(command: object, signal?: AbortSignal): Promise<Data> {
  const parsed = operationsAction.safeParse({ action: "operations", command });
  if (!parsed.success)
    throw Error(
      "Check the fields and select a future follow-up in IST for open leads.",
    );
  const res = await fetch("/api/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
    signal,
  });
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "Record changed. Refresh before retrying."
        : res.status === 429
          ? "Too many requests. Try again later."
          : "Access unavailable. Check your account and sign in with MFA.",
    );
  return res.json();
}
export default function Operations({ platform, email = false }: { platform: boolean; email?: boolean }) {
  const [mail, showMail] = useState(email);
  const [dark, toggle] = useState(false);
  const [tab, select] = useState<Tab>(platform ? "tenants" : "support");
  return (
    <div
      className="shell operations-shell"
      data-theme={dark ? "dark" : "light"}
    >
      <main className="ops mx-auto max-w-5xl px-4 py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold tracking-widest text-muted-foreground">
              GYMOS
            </p>
            <h1 className="text-3xl font-bold">
              {platform ? "Super Admin" : email ? "Email settings" : "Gym support"}
            </h1>
          </div>
          <button
            className="btn"
            aria-pressed={dark}
            onClick={() => toggle(!dark)}
          >
            Dark mode
          </button>
          {email && <Link className="btn" href="/desk">Gym desk</Link>}
          <Link className="btn" href="/login">
            Account
          </Link>
        </header>
        {platform && (
          <nav aria-label="Operations" className="my-5 flex flex-wrap gap-2">
            {(Object.keys(tabs) as Tab[]).map((k) => (
              <button
                key={k}
                className="btn"
                aria-pressed={!mail && tab === k}
                onClick={() => { showMail(false); select(k); }}
              >
                {tabs[k]}
              </button>
            ))}
          <button className="btn" aria-pressed={mail} onClick={() => showMail(true)}>Email</button>
          </nav>
        )}
        {mail ? <EmailCenter audience={platform ? "platform" : "owner"} /> : <Panel key={tab} tab={tab} platform={platform} />}
      </main>
    </div>
  );
}
function Panel({ tab, platform }: { tab: Tab; platform: boolean }) {
  const [page, go] = useState(0);
  const [refresh, reload] = useState(0);
  const [data, set] = useState<Data>();
  const [busy, lock] = useState(true);
  const [notice, say] = useState("Loading…");
  useEffect(() => {
    const abort = new AbortController();
    request({ op: "list", tab, page }, abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) {
          set(result);
          say("");
          lock(false);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) {
          say(e.message);
          lock(false);
        }
      });
    return () => abort.abort();
  }, [tab, page, refresh]);
  function load(n: number) {
    set(undefined);
    say("Loading…");
    lock(true);
    go(n);
    reload((v) => v + 1);
  }
  function submit(op: string, row?: Target, extra: object = {}) {
    return async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      if ("stage" in fields && ["paid", "lost"].includes(String(fields.stage)))
        delete fields.due;
      const due = fields.due
        ? new Date(fields.due + ":00+05:30").toISOString()
        : null;
      lock(true);
      say("Saving…");
      try {
        const result = await request({
          op,
          tab,
          ...(row && { id: row.id, revision: row.revision }),
          ...fields,
          ...extra,
          ...(["lead", "advance"].includes(op) && { due }),
        });
        form.reset();
        set(result);
        go(0);
        say("Saved.");
      } catch (e) {
        say(e instanceof Error ? e.message : "Refresh to check the result.");
      } finally {
        lock(false);
      }
    };
  }
  const s = data?.summary;
  return (
    <>
      <div className="my-4 flex items-center justify-between gap-2">
        <p role="status">{notice || "All times in IST"}</p>
        <button disabled={busy} className="btn" onClick={() => load(page)}>
          Refresh
        </button>
      </div>
      {data && (
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          {tab === "tenants" && s && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Object.entries({
                  "Monthly recurring": money(s.mrr ?? 0),
                  "Recurring gyms": s.recurring,
                  Gyms: s.gyms,
                  Trials: s.trials,
                  "Past due": s.pastDue,
                  Suspended: s.suspended,
                }).map(([k, v]) => (
                  <div className="metric" key={k}>
                    {k}
                    <strong className="block text-xl">{v}</strong>
                  </div>
                ))}
              </div>
              <p>
                MRR includes active paid mandates, including suspended gyms.
                Annual prices are divided by 12. Pending cancellations are
                excluded. Suspension blocks gym access and leaves billing
                unchanged.
              </p>
            </>
          )}
          {tab === "sales" && (
            <>
              <div className="flex flex-wrap gap-2">
                {stages.map((stage) => (
                  <span className="metric capitalize" key={stage}>
                    {stage} · {s?.[stage] ?? 0}
                  </span>
                ))}
              </div>
              <details>
                <summary>Add qualified gym</summary>
                <form onSubmit={submit("lead")}>
                  {[
                    "gym",
                    "city",
                    "source",
                    "contact",
                    "website",
                    "requirements",
                  ].map((k, i) => (
                    <label key={k}>
                      {k === "contact"
                        ? "Phone (+country code)"
                        : k === "website"
                          ? "Website (optional, https)"
                          : k === "requirements"
                            ? "Requirements (optional)"
                            : k}
                      <input
                        name={k}
                        maxLength={[100, 80, 60, 16, 250, 400][i]}
                        required={i < 4}
                        type={i === 3 ? "tel" : i === 4 ? "url" : "text"}
                      />
                    </label>
                  ))}
                  <Followup required />
                  <button className="btn primary">Save lead</button>
                </form>
              </details>
            </>
          )}
          {tab === "support" && (
            <>
              <p>
                Share only the issue. Omit passwords, payment details and member
                information. Latest 30 messages per ticket.
              </p>
              {!platform && (
                <div className="grid gap-4">
                <form onSubmit={submit("open")}>
                  <label>
                    Subject
                    <input
                      required
                      minLength={3}
                      maxLength={120}
                      name="subject"
                    />
                  </label>
                  <label>
                    Issue
                    <textarea required name="body" maxLength={800} />
                  </label>
                  <p>Use a separate privacy request below for exports or account closure.</p>
                  <button className="btn primary">Open ticket</button>
                </form>
                <details>
                  <summary>Data export or account closure</summary>
                  <p>Support will verify ownership and review retention before taking action. Opening a request leaves access and records unchanged.</p>
                  <form onSubmit={submit("open")}>
                    <label>Request type
                      <select name="subject" required defaultValue="">
                        <option value="" disabled>Choose a request</option>
                        <option>Gym data export</option>
                        <option>Account closure and deletion review</option>
                        <option>Data correction review</option>
                      </select>
                    </label>
                    <label>Scope without personal details
                      <textarea required name="body" maxLength={800} />
                    </label>
                    <button className="btn">Submit privacy request</button>
                  </form>
                </details>
                </div>
              )}
            </>
          )}
          {!data.rows.length && <p>No records on this page.</p>}
          {data.rows.slice(0, 20).map((r, i) => {
            if ("active" in r)
              return (
                <article key={r.id + r.revision}>
                  <h2>
                    {r.slug} · {r.active ? "Enabled" : "Suspended"}
                  </h2>
                  <p>
                    {r.code || "No plan"} · {r.status} {r.cycle} ·{" "}
                    {r.paid_until ? "Paid" : "Trial"} until{" "}
                    {date(r.paid_until || r.trial_end)}
                  </p>
                  <details>
                    <summary>{r.active ? "Suspend" : "Restore"} access</summary>
                    <form onSubmit={submit("status", r, { active: !r.active })}>
                      <label>
                        Audit reason
                        <input
                          required
                          name="reason"
                          minLength={5}
                          maxLength={200}
                        />
                      </label>
                      <button className="btn primary">
                        Confirm {r.active ? "suspension" : "restore"} for{" "}
                        {r.slug}
                      </button>
                    </form>
                  </details>
                </article>
              );
            if ("subject" in r)
              return (
                <article key={r.id + r.revision}>
                  <h2>{r.subject}</h2>
                  <p>
                    {r.slug} · {r.closed ? "Closed" : "Open"}
                  </p>
                  {r.messages.map((m, j) => (
                    <blockquote key={j}>
                      <strong>
                        {m.staff ? "GYMOS" : "Gym"} · {date(m.sent_at)}
                      </strong>
                      <p>{m.body}</p>
                    </blockquote>
                  ))}
                  {!r.closed && (
                    <>
                      <form onSubmit={submit("reply", r)}>
                        <label>
                          Reply
                          <textarea name="body" required maxLength={800} />
                        </label>
                        <button className="btn primary">Send reply</button>
                      </form>
                      <details>
                        <summary>Close ticket</summary>
                        <form onSubmit={submit("close", r)}>
                          <button className="btn">Confirm closure</button>
                        </form>
                      </details>
                    </>
                  )}
                </article>
              );
            if ("gym" in r)
              return (
                <article key={r.id + r.revision}>
                  <h2>
                    {r.gym} · {r.stage}
                  </h2>
                  <p>
                    {r.city} · {r.source} · {r.contact}
                  </p>
                  <p>
                    {r.website} {r.requirements}
                  </p>
                  {r.followup_at && (
                    <>
                      <p>Follow up {date(r.followup_at)}</p>
                      <form onSubmit={submit("advance", r)}>
                        <label>
                          Stage
                          <select name="stage">
                            {[
                              r.stage,
                              stages[stages.indexOf(r.stage) + 1],
                              "lost",
                            ].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Outcome
                          <input name="outcome" required maxLength={400} />
                        </label>
                        <Followup />
                        <button className="btn primary">Record activity</button>
                      </form>
                    </>
                  )}
                  {r.history && (
                    <details>
                      <summary>Recent activities</summary>
                      {r.history.map((h, j) => (
                        <p key={j}>
                          {date(h.occurred_at)} · {h.stage} · {h.outcome}
                        </p>
                      ))}
                    </details>
                  )}
                </article>
              );
            return (
              <article key={i}>
                <h2>{r.action}</h2>
                <p>
                  {date(r.created_at)} · Operator {r.actor}
                </p>
                {r.target && <p>Record {r.target}</p>}
                <p>{r.reason}</p>
              </article>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="btn"
              disabled={!page}
              onClick={() => load(page - 1)}
            >
              Previous
            </button>
            Page {page + 1}
            <button
              className="btn"
              disabled={data.rows.length <= 20}
              onClick={() => load(page + 1)}
            >
              Next
            </button>
          </div>
        </fieldset>
      )}
    </>
  );
}
function Followup({ required = false }: { required?: boolean }) {
  return (
    <label>
      Next follow-up (IST{!required && ", open stages only"})
      <input required={required} name="due" type="datetime-local" />
    </label>
  );
}
