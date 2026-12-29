"use client";

import { useWorkspaceHistory } from "@/components/ui/workspace-history";
import { useViewState } from "./view-state";
import { DeskShell } from "@/components/ui/desk-shell";
import { Overview, SubscriptionSummary } from "./overview";
import {
  ConfirmationDialog,
  DetailDrawer,
  DataUnavailable,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/management/controls";
import { DataTable } from "@/components/ui/primitives";
import { Pricing } from "./catalog";
import { Platform } from "./platform";
import EmailCenter from "@/features/email-center";

import { useState, useEffect, type FormEvent } from "react";
import { stages, subscriptionStates, mandateCycles } from "./schema";
import { operationsRequest, AccessDenied } from "./request";
import { GymDirectory } from "./gyms";
import { TrialPicker } from "./trial-picker";
import { AuditFilters, History, emptyAudit } from "./records";
import { type TicketFilter } from "./inbox";
import "./desk.css";

const humanize = (s: string) =>
  s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ");
const tabs = {
  tenants: "Subscriptions",
  sales: "Sales",
  support: "Support",
  audit: "Audit",
};
type Tab = keyof typeof tabs;
type Target = { id: string; revision: number };
type Gym = Target & {
  subscription: string | null;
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
  subscription_id: string | null;
  converted_at: string | null;
  due_now: boolean;
  followup_at: string | null;
  history: { stage: string; outcome: string; occurred_at: string }[] | null;
};
type Ticket = Target & {
  slug: string;
  subject: string;
  closed: boolean;
  updated: string;
  messages: { staff: boolean; body: string; sent_at: string }[];
};
type Audit = {
  id?: string;
  actor: string;
  action: string;
  target: string | null;
  reason: string | null;
  created_at: string;
};
type Data = {
  matched?: number;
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
const request = operationsRequest<Data>;
export default function Operations({
  platform,
  initialDark = false,
}: {
  platform: boolean;
  initialDark?: boolean;
}) {
  if (platform)
    return (
      <Platform initialDark={initialDark}>
        {(view, denied, navigate, ticket, filter) =>
          view === "catalog" ? (
            <Pricing denied={denied} />
          ) : view === "gyms" ? (
            <GymDirectory key={filter ?? "all"} denied={denied} initial={filter} />
          ) : view === "overview" ? (
            <Overview denied={denied} navigate={navigate} />
          ) : view === "email" ? (
            <EmailCenter audience="platform" onDenied={denied} />
          ) : (
            <Panel
              ticket={ticket}
              key={ticket ?? view}
              openPlans={
                view === "tenants" ? () => navigate("catalog") : undefined
              }
              tab={view}
              platform
              denied={denied}
            />
          )
        }
      </Platform>
    );
  return <DeskShell title="Support" Workspace={OwnerSupport} />;
}

function OwnerSupport() {
  return (
    <div className="ops owner-support">
      <h2>Gym support</h2>
      <p>Tickets cover the entire gym. Owners and platform support can read this conversation.</p>
      <Panel tab="support" platform={false} />
    </div>
  );
}

function Panel({
  tab,
  platform,
  denied,
  ticket,
  openPlans,
}: {
  openPlans?: () => void;
  ticket?: string;
  tab: Tab;
  platform: boolean;
  denied?: () => void;
}) {
  const [inbox, setInbox] = useViewState<TicketFilter>((ticket ?? tab) + ":inbox", "all");
  const [term, setTerm] = useViewState((ticket ?? tab) + ":term", "");
  const [audit, setAudit] = useViewState((ticket ?? tab) + ":audit", emptyAudit);
  const supportFilter = platform && tab === "support";
  const [queue, setQueue] = useViewState((ticket ?? tab) + ":queue", {
    stage: "all",
    search: "",
    dueOnly: false,
  });
  const route = useWorkspaceHistory();
  function subscriptionParam(key: string, allowed: object) {
    const value = route.params.get(key);
    return tab === "tenants" && value && Object.hasOwn(allowed, value) ? value : "all";
  }
  const status = subscriptionParam("status", subscriptionStates);
  const cycle = subscriptionParam("cycle", mandateCycles);
  const filtered = tab === "tenants" && (status !== "all" || cycle !== "all");
  const [details, inspect] = useState<Gym>();
  const [target, setTarget] = useState<Gym>();
  const [saved, showSaved] = useState(false);
  const [page, go] = useViewState((ticket ?? tab) + ":page", 0);
  const [refresh, reload] = useState(0);
  const [data, set] = useState<Data>();
  const [busy, lock] = useState(true);
  const [notice, say] = useState("Loading…");
  useEffect(() => {
    const abort = new AbortController();
    const result = request(
      supportFilter
        ? {
            op: "ticketSearch",
            tab: "records",
            search: term,
            status: inbox,
            page,
          }
        : tab === "audit"
          ? { op: "auditSearch", tab: "records", ...audit, page }
          : tab === "sales"
            ? { op: "salesQueue", tab, page, ...queue }
            : filtered
              ? { op: "subscriptions", tab, status, cycle, page }
              : { op: "list", tab, page },
      abort.signal,
    );
    result
      .then((result) => {
        if (!abort.signal.aborted) {
          set(result);
          say("");
          lock(false);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) {
          if (e instanceof AccessDenied) denied?.();
          say(e.message);
          lock(false);
        }
      });
    return () => abort.abort();
  }, [
    tab,
    page,
    refresh,
    denied,
    status,
    cycle,
    filtered,
    queue,
    supportFilter,
    inbox,
    term,
    audit,
  ]);
  useEffect(() => {
    if (!ticket || !data || refresh || page) return;
    const row = document.getElementById("ticket-" + ticket);
    if (row) {
      row.focus();
      row.scrollIntoView({ block: "center" });
    }
  }, [ticket, data, refresh, page]);
  function load(n: number) {
    set(undefined);
    showSaved(false);
    say("Loading…");
    lock(true);
    go(n);
    reload((v) => v + 1);
  }
  function submit(op: string, row?: Target, extra: object = {}) {
    return async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (busy) return;
      const form = e.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      if ("stage" in fields && ["paid", "lost"].includes(String(fields.stage)))
        delete fields.due;
      const followup = fields.due ? new Date(fields.due + "+05:30") : null;
      if (followup && !Number.isFinite(followup.getTime())) {
        showSaved(false);
        say("Enter a valid follow-up date and time in IST.");
        return;
      }
      const due = followup?.toISOString() ?? null;
      showSaved(false);
      lock(true);
      say("Saving…");
      try {
        const result = await request({
          op,
          tab,
          ...(row && { id: row.id, revision: row.revision }),
          ...fields,
          ...extra,
          ...(["lead", "advance", "linkTrial"].includes(op) && { due }),
        });
        form.reset();
        if (filtered || tab === "sales" || supportFilter) {
          if (tab === "sales" || supportFilter) go(0);
          set(undefined);
          reload((v) => v + 1);
        } else {
          set(result);
          go(0);
        }
        setTarget(undefined);
        showSaved(platform);
        say(platform ? "" : op === "close" ? "Ticket closed." : op === "reply" ? "Reply sent." : "Ticket opened.");
      } catch (e) {
        if (e instanceof AccessDenied) {
          set(undefined);
          denied?.();
        }
        setTarget(undefined);
        say(e instanceof Error ? e.message : "Refresh to check the result.");
      } finally {
        lock(false);
      }
    };
  }
  const s = data?.summary;
  return (
    <>
      {platform && (
        <PageHeader title={tabs[tab]}>
          <div className="pc-row">
            {openPlans && (
              <button className="btn primary" onClick={openPlans}>
                Manage pricing
              </button>
            )}
            <button disabled={busy} className="btn" onClick={() => load(page)}>
              Refresh
            </button>
          </div>
        </PageHeader>
      )}
      {tab === "tenants" && (
        <div
          className="mg-panel pc-filters mb-4"
          role="group"
          aria-label="Subscription filters"
        >
          <label>
            Subscription status
            <select
              value={status}
              onChange={(e) => {
                route.update({status:e.target.value}, true);
                load(0);
              }}
            >
              {Object.entries(subscriptionStates).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Billing cycle
            <select
              value={cycle}
              onChange={(e) => {
                route.update({cycle:e.target.value}, true);
                load(0);
              }}
            >
              {Object.entries(mandateCycles).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn"
            disabled={!filtered}
            onClick={() => {
              route.update({status:undefined,cycle:undefined}, true);
              load(0);
            }}
          >
            Reset
          </button>
          <p className="mg-note">
            Filters apply to records only. Metrics cover all gyms.
          </p>
        </div>
      )}
      {tab === "audit" && (
        <AuditFilters
          initial={audit}
          busy={busy}
          apply={(q) => {
            setAudit(q);
            load(0);
          }}
        />
      )}
      {platform && tab === "support" && (
        <div className="mg-panel pc-row mb-4">
          <div
            role="group"
            aria-label="Ticket status"
            className="support-filters flex flex-wrap gap-2"
          >
            {(["all", "open", "closed"] as const).map((value) => (
              <button
                key={value}
                disabled={busy}
                className={inbox === value ? "btn primary" : "btn"}
                aria-pressed={inbox === value}
                onClick={() => {
                  if (value === inbox) return;
                  setInbox(value);
                  load(0);
                }}
              >
                {humanize(value)} tickets
              </button>
            ))}
          </div>
          <form
            className="sa-search"
            key={term}
            onSubmit={(e) => {
              e.preventDefault();
              setTerm(String(new FormData(e.currentTarget).get("term")).trim());
              load(0);
            }}
            onReset={() => {
              setTerm("");
              setInbox("all");
              load(0);
            }}
          >
            <label>
              Subject, gym slug or ticket ID
              <input defaultValue={term} name="term" maxLength={100} placeholder="Search tickets" />
            </label>
            <button disabled={busy} className="btn primary">
              Search
            </button>
            <button disabled={busy} type="reset" className="btn">
              Reset
            </button>
          </form>
        </div>
      )}
      {platform && busy && !data ? (
        <LoadingSkeleton />
      ) : platform && !data ? (
        <ErrorState>{notice}</ErrorState>
      ) : (
        <div className="mb-4 flex items-center justify-between gap-2">
          <p className={platform ? "mg-time" : ""} role="status">
            {notice || "All times in IST"}
          </p>
          {!platform && (
            <button disabled={busy} className="btn" onClick={() => load(page)}>
              Refresh
            </button>
          )}
        </div>
      )}
      {saved && <Toast dismiss={() => showSaved(false)}>Saved.</Toast>}
      {data && (
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          {(supportFilter || tab === "audit") && (
            <p role="status">
              {data.matched} matched ·{" "}
              {supportFilter ? "Recently updated first" : "Newest first"}
            </p>
          )}
          {tab === "audit" && (
            <p className="mg-note">
              Platform activity · Opening the first page records an audit event.
            </p>
          )}
          {tab === "tenants" && (
            <>
              <SubscriptionSummary summary={data.summary} />
              {filtered && (
                <p role="status">
                  {data.matched} {data.matched === 1 ? "gym" : "gyms"} matched
                </p>
              )}
              {data.rows.length > 0 && (
                <div className="mg-panel pc-subs">
                  <DataTable
                    label="Gym subscriptions"
                    headers={[
                      "Gym",
                      "Access",
                      "Plan",
                      "Subscription",
                      "Validity",
                      "Action",
                    ]}
                    rows={data.rows
                      .slice(0, 20)
                      .filter((r): r is Gym => "active" in r)
                      .map((r) => [
                        <button
                          className="pc-link"
                          key="detail"
                          aria-label={"Subscription for " + r.slug}
                          onClick={() => inspect(r)}
                        >
                          {r.slug}
                        </button>,
                        <StatusBadge
                          key="access"
                          tone={r.active ? "positive" : "critical"}
                        >
                          {r.active ? "Enabled" : "Suspended"}
                        </StatusBadge>,
                        r.code ? humanize(r.code) : "No plan",
                        [r.status, r.cycle]
                          .filter(Boolean)
                          .map(humanize)
                          .join(" · ") || <DataUnavailable key="status" />,
                        r.paid_until || r.trial_end ? (
                          (r.paid_until ? "Paid until " : "Trial until ") +
                          date(r.paid_until || r.trial_end)
                        ) : (
                          <DataUnavailable key="date" />
                        ),
                        <button
                          key="change"
                          className="btn"
                          onClick={() => setTarget(r)}
                        >
                          {r.active ? "Suspend" : "Restore"} access
                        </button>,
                      ])}
                  />
                </div>
              )}
              {details && (
                <DetailDrawer
                  title="Subscription details"
                  close={() => inspect(undefined)}
                >
                  <h3 className="mt-4 font-semibold">{details.slug}</h3>
                  <dl className="pc-terms">
                    <div>
                      <dt>Gym access</dt>
                      <dd>{details.active ? "Enabled" : "Suspended"}</dd>
                    </div>
                    <div>
                      <dt>Plan</dt>
                      <dd>
                        {details.code ? (
                          humanize(details.code)
                        ) : (
                          <DataUnavailable />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Subscription</dt>
                      <dd>
                        {details.status ? (
                          humanize(details.status)
                        ) : (
                          <DataUnavailable />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Running mandate cycle</dt>
                      <dd>
                        {details.cycle ? (
                          humanize(details.cycle)
                        ) : (
                          <DataUnavailable />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Trial end · IST</dt>
                      <dd>
                        {details.trial_end ? (
                          date(details.trial_end)
                        ) : (
                          <DataUnavailable />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Paid until · IST</dt>
                      <dd>
                        {details.paid_until ? (
                          date(details.paid_until)
                        ) : (
                          <DataUnavailable />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Subscription ID</dt>
                      <dd>{details.subscription ?? <DataUnavailable />}</dd>
                    </div>
                  </dl>
                  <p className="mg-note">
                    Paid dates exclude any applicable grace period. Gym access
                    changes do not cancel billing.
                  </p>
                </DetailDrawer>
              )}
              {target && (
                <ConfirmationDialog
                  title={
                    (target.active ? "Suspend " : "Restore ") +
                    target.slug +
                    " access"
                  }
                  close={() => setTarget(undefined)}
                >
                  <p>Only gym access changes. Billing continues unchanged.</p>
                  <form
                    onSubmit={submit("status", target, {
                      active: !target.active,
                    })}
                  >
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
                      Confirm {target.active ? "suspension" : "restore"} for{" "}
                      {target.slug}
                    </button>
                  </form>
                </ConfirmationDialog>
              )}
            </>
          )}
          {tab === "sales" && (
            <>
              <div
                className="sa-funnel"
                aria-label="All leads by stage"
                role="group"
              >
                {stages.map((stage) => (
                  <button
                    className="metric"
                    aria-pressed={queue.stage === stage}
                    key={stage}
                    onClick={() => {
                      setQueue({
                        ...queue,
                        stage: queue.stage === stage ? "all" : stage,
                      });
                      load(0);
                    }}
                  >
                    {humanize(stage)} <strong>{s ? (s[stage] ?? 0) : 0}</strong>
                  </button>
                ))}
              </div>
              <form
                className="mg-panel sa-filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = new FormData(e.currentTarget);
                  setQueue({
                    stage: String(values.get("stage")),
                    search: String(values.get("source")).trim(),
                    dueOnly: values.has("due"),
                  });
                  load(0);
                }}
              >
                <label>
                  Stage filter
                  <select name="stage" defaultValue={queue.stage}>
                    <option value="all">All stages</option>
                    {stages.map((stage) => (
                      <option key={stage} value={stage}>
                        {humanize(stage)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Source contains
                  <input
                    name="source"
                    maxLength={60}
                    defaultValue={queue.search}
                    placeholder="All sources"
                  />
                </label>
                <label className="sa-check">
                  <input
                    type="checkbox"
                    name="due"
                    defaultChecked={queue.dueOnly}
                  />
                  Due now
                </label>
                <button className="btn primary">Apply filters</button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setQueue({ stage: "all", search: "", dueOnly: false });
                    load(0);
                  }}
                >
                  Reset
                </button>
              </form>
              <p className="mg-note" role="status">
                {data.matched} matched · Earliest follow-up first · Stage totals
                cover all leads
              </p>
              <details>
                <summary>Add qualified gym</summary>
                <form className="sa-create" onSubmit={submit("lead")}>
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
                <div className="panel grid gap-4">
                  <h2>New ticket</h2>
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
                    <p>
                      Use a separate privacy request below for exports or
                      account closure.
                    </p>
                    <button className="btn primary">Open ticket</button>
                  </form>
                  <details>
                    <summary>Data export or account closure</summary>
                    <p>
                      Support will verify ownership and review retention before
                      taking action. Opening a request leaves access and records
                      unchanged.
                    </p>
                    <form onSubmit={submit("open")}>
                      <label>
                        Request type
                        <select name="subject" required defaultValue="">
                          <option value="" disabled>
                            Choose a request
                          </option>
                          <option>Gym data export</option>
                          <option>Account closure and deletion review</option>
                          <option>Data correction review</option>
                        </select>
                      </label>
                      <label>
                        Scope without personal details
                        <textarea required name="body" maxLength={800} />
                      </label>
                      <button className="btn">Submit privacy request</button>
                    </form>
                  </details>
                </div>
              )}
            </>
          )}
          {ticket &&
            !refresh &&
            !page &&
            !data.rows
              .slice(0, 20)
              .some((r) => "id" in r && r.id === ticket) && (
              <p role="status">
                This ticket is no longer on the first page. Check the following
                pages.
              </p>
            )}
          {!data.rows.length &&
            (platform && tab === "support" ? (
              <EmptyState>
                {term
                  ? "No tickets match your search."
                  : inbox === "all"
                    ? "No tickets yet."
                    : "No " + inbox + " tickets."}
              </EmptyState>
            ) : platform ? (
              <EmptyState />
            ) : (
              <p>No records on this page.</p>
            ))}
          {data.rows.slice(0, 20).map((r, i) => {
            if ("active" in r) return null;
            if ("subject" in r)
              return (
                <article
                  tabIndex={-1}
                  className={platform ? "support-thread" : "panel"}
                  id={"ticket-" + r.id}
                  key={r.id + r.revision}
                >
                  {platform ? (
                    <header className="pc-row">
                      <div>
                        <h2>{r.subject}</h2>
                        <p className="mg-note">
                          {r.slug} · Updated {date(r.updated)} IST
                        </p>
                      </div>
                      <StatusBadge tone={r.closed ? "neutral" : "positive"}>
                        {r.closed ? "Closed" : "Open"}
                      </StatusBadge>
                    </header>
                  ) : (
                    <>
                      <h2>{r.subject}</h2>
                      <p>
                        {r.slug} · {r.closed ? "Closed" : "Open"} · Updated {date(r.updated)} IST
                      </p>
                    </>
                  )}
                  {platform && (
                    <History kind="ticket" id={r.id} denied={denied} />
                  )}
                  {r.messages?.map((m, j) => (
                    <blockquote key={j} data-staff={platform && m.staff}>
                      <strong>
                        {m.staff ? "GYMCREST" : "Gym"} · {date(m.sent_at)}
                      </strong>
                      <p>{m.body}</p>
                    </blockquote>
                  ))}
                  {platform && (
                    <details>
                      <summary>Ticket ID</summary>
                      <p>{r.id}</p>
                    </details>
                  )}
                  {platform && r.closed && (
                    <p className="mg-note">
                      This conversation is closed. Replies are disabled.
                    </p>
                  )}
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
                        {!platform && <p>Closing this ticket ends replies for both sides.</p>}
                        {platform && (
                          <p>
                            Close “{r.subject}” for {r.slug}? Neither side can
                            reply after closure.
                          </p>
                        )}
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
                  <div className="pc-row">
                    <div>
                      <h2>{r.gym}</h2>
                      <p>
                        {r.city} · {r.source} · {r.contact}
                      </p>
                    </div>
                    <StatusBadge
                      tone={r.stage === "paid" ? "positive" : "neutral"}
                    >
                      {humanize(r.stage)}
                    </StatusBadge>
                  </div>
                  <p>
                    {r.website} {r.requirements}
                  </p>
                  {r.subscription_id && (
                    <p>Linked subscription · {r.subscription_id}</p>
                  )}
                  {r.converted_at && <p>Converted · {date(r.converted_at)}</p>}
                  {r.followup_at && (
                    <>
                      <div className="pc-row mt-3">
                        <StatusBadge tone={r.due_now ? "warning" : "neutral"}>
                          {r.due_now ? "Due now" : "Follow up"} ·{" "}
                          {date(r.followup_at)}
                        </StatusBadge>
                      </div>
                      <details>
                        <summary>Update activity</summary>
                        <form onSubmit={submit("advance", r)}>
                          <label>
                            Stage
                            <select name="stage">
                              {[
                                r.stage,
                                stages[stages.indexOf(r.stage) + 1],
                                "lost",
                              ]
                                .filter((v) => v && v !== "paid")
                                .map((v) => (
                                  <option key={v} value={v}>
                                    {humanize(v!)}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <label>
                            Outcome
                            <input name="outcome" required maxLength={400} />
                          </label>
                          <Followup />
                          <button className="btn primary">
                            Record activity
                          </button>
                        </form>
                      </details>
                      {!r.subscription_id &&
                        (r.stage === "demo" || r.stage === "trial") && (
                          <TrialPicker
                            gym={r.gym}
                            denied={denied}
                            submit={submit("linkTrial", r)}
                          />
                        )}
                    </>
                  )}
                  <History kind="lead" id={r.id} denied={denied} />
                  {r.history && (
                    <details className="sa-recent">
                      <summary>Recent activities</summary>
                      {r.history.map((h, j) => (
                        <p key={j}>
                          {date(h.occurred_at)} · {humanize(h.stage)} ·{" "}
                          {h.outcome}
                        </p>
                      ))}
                    </details>
                  )}
                </article>
              );
            return (
              <article key={i} className="grid gap-3">
                <div className="pc-row">
                  <h2>{r.action.split(".").map(humanize).join(" · ")}</h2>
                  <time className="mg-note" dateTime={r.created_at}>
                    {date(r.created_at)} IST
                  </time>
                </div>
                {r.reason && <p>Reason · {r.reason}</p>}
                <details>
                  <summary>Event details</summary>
                  <dl className="pc-terms">
                    {r.id && (
                      <div>
                        <dt>Event ID</dt>
                        <dd>{r.id}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Action</dt>
                      <dd>{r.action}</dd>
                    </div>
                    <div>
                      <dt>Operator</dt>
                      <dd>{r.actor}</dd>
                    </div>
                    {r.target && (
                      <div>
                        <dt>Record</dt>
                        <dd>{r.target}</dd>
                      </div>
                    )}
                  </dl>
                </details>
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
            {data.matched !== undefined &&
              " of " + Math.max(1, Math.ceil(data.matched / 20))}
            <button
              className="btn"
              disabled={data.rows.length <= 20 || page >= 100000}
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
      <input required={required} name="due" type="datetime-local" max="9999-12-31T23:59" />
    </label>
  );
}
