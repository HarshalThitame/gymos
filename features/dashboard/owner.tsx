"use client";
import { deskFetch } from "@/components/ui/desk-navigation";
import { useEffect, useRef, useState } from "react";
import { Clock3, Wallet, ScanLine, RefreshCw, Users } from "lucide-react";
import { Feedback } from "@/components/ui/primitives";
import { totals } from "../analytics/schema";
import type { Dashboard } from "./schema";
import "./owner.css";
import ManagerToday from "./manager";

type Home = Extract<Dashboard, { view: "owner" | "manager" }>;
type Query = {
  previous?: boolean;
  anchor?: string;
  cursors?: NonNullable<Home["next"]>[];
};
const money = (value: number) =>
  (value / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: value % 100 ? 2 : 0,
  });
const date = (day: string) =>
  new Date(day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);

export default function BranchToday({ branch, view, leads }: { branch: string; view: "owner" | "manager"; leads: boolean }) {
  const [query, request] = useState<Query>({});
  const [result, set] = useState<{ home?: Home; error?: string }>({});
  const { home, error } = result;
  const { previous = false, cursors = [] } = query;
  const focusAfterRead = useRef<string | null>(null);
  useEffect(() => {
    if (home && focusAfterRead.current) {
      document.querySelector<HTMLElement>(focusAfterRead.current)?.focus();
      focusAfterRead.current = null;
    }
  }, [home]);
  function load(q: Query, target = ".owner-today > .ot-row button") {
    focusAfterRead.current = target;
    set({});
    request(q);
  }
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      const { anchor, previous, cursors } = query;
      // The first read uses the database's branch-local week. Include today in historical reads.
      const range = anchor
        ? { from: shift(anchor, previous ? -13 : -6), to: anchor }
        : undefined;
      const response = await deskFetch({
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dashboard",
          view,
          branch,
          range,
          cursor: cursors?.at(-1),
        }),
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Request limit reached. Try again later."
            : [401, 403].includes(response.status)
              ? "Check your session, branch access and subscription."
              : "Unable to load this branch.",
        );
      const data: Home = await response.json();
      if (controller.signal.aborted) return;
      if (data.view !== view || data.branch !== branch)
        throw Error("Branch unavailable.");
      if (anchor && anchor !== data.today) {
        request({});
        return;
      }
      set({ home: data });
    }
    void read().catch((e) => {
      if (!controller.signal.aborted)
        set({
          error:
            e instanceof TypeError
              ? "Check your connection and retry."
              : e.message,
        });
    });
    return () => controller.abort();
  }, [branch, query, view]);
  if (error)
    return (
      <div role="alert">
        {error}{" "}
        <button className="btn" onClick={() => load({ ...query })}>
          Retry
        </button>
      </div>
    );
  if (!home) return <Feedback state="Loading" />;
  const { today, days, metrics: m, rows, next } = home;
  if (view === "manager") return (
    <ManagerToday home={home} leads={leads} money={money} date={date}
      refresh={() => load({})} cursors={cursors}
      page={stack => load({ anchor: today, cursors: stack }, "#renewals")} />
  );
  const current = days.at(-1)!;
  const week = days.slice(0, 7);
  const total = totals(week);
  const from = week[0]!.day,
    to = week[6]!.day;
  const cards = [
    [Wallet, "Net collections", money(current.net)],
    [ScanLine, "Check-ins", current.visits],
    [RefreshCw, "Renewal starts", current.renewals],
    [Users, "Eligible members", m.eligible],
  ] as const;
  const values = week.map((d) => d.net);
  const high = Math.max(0, ...values),
    low = Math.min(0, ...values),
    span = high - low || 1;
  const baseline = (high / span) * 100;
  const page = (stack: Query["cursors"]) =>
    load({ ...query, anchor: today, cursors: stack }, "#renewals");
  return (
    <div className="owner-today">
      <div className="ot-row">
        <span>
          Today · {today} ·{" "}
          {new Date(home.asOf).toLocaleTimeString("en-IN", {
            timeZone: home.zone,
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          {home.zone}
        </span>
        <button className="btn" onClick={() => load({})}>
          <RefreshCw aria-hidden /> Refresh
        </button>
      </div>
      <div className="ot-cards">
        {cards.map(([Icon, name, value]) => (
          <article key={name}>
            <div>
              <Icon aria-hidden />
              {name}
            </div>
            <strong>{value}</strong>
            <small>
              {name === "Eligible members" ? "As of today" : "Today"}
            </small>
          </article>
        ))}
      </div>
      <div className="ot-body">
        <section className="ot-attention">
          <div className="ot-row">
            <h2>Needs attention</h2>
            <Clock3 color="var(--action)" size={21} />
          </div>
          <div className="ot-row ot-item">
            <div>
              Expiring memberships
              <small>
                Through {date(shift(today, 6))} · includes booked renewals
              </small>
            </div>
            <strong>{m.ending}</strong>
          </div>
          <div className="ot-row ot-item">
            <div>
              <a href={`/desk/members?branch=${branch}&filter=dues`}>
                Outstanding dues
              </a>
              <small>All unpaid balances</small>
            </div>
            <strong>{money(m.dues)}</strong>
          </div>
          <div className="ot-row ot-item">
            {m.followupsDue === null ? (
              "Lead follow-ups"
            ) : (
              <a href={`/desk/leads?branch=${branch}&filter=due`}>
                Lead follow-ups due
              </a>
            )}
            <strong>{m.followupsDue ?? "Unavailable"}</strong>
          </div>
          <div className="ot-actions">
            <a className="btn primary" href="#renewals">
              Review renewals
            </a>
            <a className="btn" href="/desk/finance">
              Open finance
            </a>
          </div>
        </section>
        <section className="ot-trend">
          <div className="ot-row">
            <h2>Net collections</h2>
            <small>
              {date(from)} – {date(to)}
            </small>
          </div>
          <div className="ot-actions" role="group" aria-label="Chart period">
            {[true, false].map((p) => (
              <button
                key={String(p)}
                className={p === previous ? "btn primary" : "btn"}
                aria-pressed={p === previous}
                onClick={() => {
                  if (p !== previous)
                    load(
                      { ...query, anchor: today, previous: p },
                      ".ot-trend [aria-pressed=true]",
                    );
                }}
              >
                {p ? "Previous" : "Last"} 7 days
              </button>
            ))}
          </div>
          <strong role="status">{money(total.net)}</strong>
          <small>
            {total.visits} {total.visits === 1 ? "check-in" : "check-ins"} ·
            Receipts less refunds
          </small>
          {high === low ? (
            <p role="status">Net collections were zero on all seven days.</p>
          ) : (
            <div className="ot-plot" aria-hidden="true">
              <i style={{ bottom: 100 - baseline + "%" }} />
              {week.map((d) => (
                <div key={d.day} title={money(d.net)}>
                  <b
                    style={{
                      top: baseline - (Math.max(d.net, 0) / span) * 100 + "%",
                      height: (Math.abs(d.net) / span) * 100 + "%",
                      background: d.net < 0 ? "var(--danger)" : undefined,
                    }}
                  />
                  <span>{d.day.slice(-2)}</span>
                </div>
              ))}
            </div>
          )}
          <details>
            <summary>Daily figures</summary>
            {week.map((d) => (
              <div key={d.day} className="ot-row">
                {date(d.day)}
                <strong>{money(d.net)}</strong>
              </div>
            ))}
          </details>
          <a href={`/desk/reports?branch=${branch}&from=${from}&to=${to}`}>
            View full reports
          </a>
        </section>
      </div>
      <section id="renewals" tabIndex={-1}>
        <div className="ot-row">
          <h2>Open renewals</h2>
          <a href="/desk/memberships">Open memberships</a>
        </div>
        <small>
          Next seven days including today · excludes consecutive booked renewals
        </small>
        {rows.length ? (
          rows.map((row) => (
            <div className="ot-row ot-item" key={row.id}>
              <strong>{row.member}</strong>Last valid day · {date(row.last)}
            </div>
          ))
        ) : (
          <p>No open renewals on this page.</p>
        )}
        {(next || cursors.length > 0) && (
          <div className="ot-actions">
            <button
              className="btn"
              disabled={!cursors.length}
              onClick={() => page(cursors.slice(0, -1))}
            >
              Previous page
            </button>
            <span>Page {cursors.length + 1}</span>
            <button
              className="btn"
              disabled={!next}
              onClick={() => next && page([...cursors, next])}
            >
              Next page
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
