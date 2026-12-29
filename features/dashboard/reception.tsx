"use client";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import dynamic from "next/dynamic";
import type { DeskBranch } from "@/components/ui/desk-access";
import { Button, Field } from "@/components/ui/primitives";
import { list, message } from "../members/client";
import type { Directory } from "../members/schema";
import { dashboardResponse, type Dashboard } from "./schema";
import "./reception.css";

const loading = () => <p role="status">Opening member…</p>;
const screens = {
  Visits: dynamic(() => import("../attendance/desk").then((m) => m.Workspace), {
    loading,
  }),
  Membership: dynamic(
    () => import("../memberships/desk").then((m) => m.Workspace),
    { loading },
  ),
  Billing: dynamic(() => import("../finance/desk").then((m) => m.Workspace), {
    loading,
  }),
};
type Screen = keyof typeof screens;
type Home = Extract<Dashboard, { view: "reception" }>;
type Cursor = NonNullable<Home["next"]>;

export default function Reception({
  branch,
  access,
}: {
  branch: string;
  access: DeskBranch;
}) {
  const [selected, select] = useState("");
  const [screen, show] = useState<Screen>("Visits");
  const [query, search] = useState("");
  const [results, setResults] = useState<Directory>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const pending = useRef<AbortController | null>(null);
  const detail = useRef<HTMLHeadingElement>(null);
  const [revision, refresh] = useState(0);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (selected) detail.current?.focus();
  }, [selected, screen]);
  async function find(after?: string) {
    pending.current?.abort();
    const controller = (pending.current = new AbortController());
    wait(true);
    fail("");
    select("");
    setResults(undefined);
    try {
      const data = await list(
        branch,
        { query: query.trim(), status: "active", after },
        controller.signal,
      );
      if (!controller.signal.aborted) setResults(data);
    } catch (e) {
      if (!controller.signal.aborted) fail(message(e));
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  function open(number: string, next: Screen) {
    pending.current?.abort();
    wait(false);
    select(number);
    show(next);
  }
  const Workspace = screens[screen];
  return (
    <div className="front-desk">
      <section className="panel">
        <h2>Find a member</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void find();
          }}
        >
          <Field
            id="lookup"
            label="Name or member number"
            maxLength={100}
            required
            value={query}
            onChange={(e) => {
              search(e.target.value);
              setResults(undefined);
              fail("");
            }}
            disabled={busy}
          />
          <Button
            type="submit"
            className="primary"
            disabled={!query.trim() || busy}
          >
            <Search aria-hidden />
            {busy ? "Searching…" : "Search"}
          </Button>
        </form>
        {error && <p role="alert">{error}</p>}
        {results && !results.rows.length && (
          <p role="status">No active members found in this branch.</p>
        )}
        {results?.rows.map((m) => (
          <button
            className="front-row"
            key={m.id}
            onClick={() => open(m.member_no, "Visits")}
          >
            <strong>{m.name}</strong>
            <span>{m.member_no}</span>
          </button>
        ))}
        {results?.next && (
          <Button onClick={() => find(results.next!)}>More results</Button>
        )}
      </section>
      <div className="front-columns">
        {selected && (
          <section className="front-detail grid min-w-0 gap-4">
            <div className="panel front-switcher">
              <h2 ref={detail} tabIndex={-1}>
                Member · {selected}
              </h2>
              <div className="front-tabs">
                {(Object.keys(screens) as Screen[]).map((s) => (
                  <Button
                    key={s}
                    aria-pressed={screen === s}
                    className={screen === s ? "primary" : ""}
                    onClick={() => show(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>
              <Button
                onClick={() => {
                  select("");
                  setResults(undefined);
                  search("");
                  refresh((n) => n + 1);
                  document.getElementById("lookup")?.focus();
                }}
              >
                Done
              </Button>
            </div>
            <Workspace key={selected} branch={branch} selected={selected} />
          </section>
        )}
        <Queue
          key={revision}
          branch={branch}
          leads={access.leads}
          open={(number) => open(number, "Membership")}
        />
      </div>
    </div>
  );
}

function Queue({
  branch,
  leads,
  open,
}: {
  branch: string;
  leads: boolean;
  open: (number: string) => void;
}) {
  const [stack, page] = useState<Cursor[]>([]);
  const [home, set] = useState<Home>();
  const [error, fail] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/access", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dashboard",
          view: "reception",
          branch,
          cursor: stack.at(-1),
        }),
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Please wait before refreshing."
            : response.status === 401
              ? "Sign in again."
              : response.status === 403
                ? "Refresh your branch access."
                : "Cannot load renewals. Try again.",
        );
      const data = dashboardResponse.parse(await response.json());
      if (data.view !== "reception" || data.branch !== branch)
        throw Error("Unexpected branch response.");
      if (!controller.signal.aborted) set(data);
    }
    load().catch((e) => {
      if (!controller.signal.aborted)
        fail(
          e instanceof Error && e.constructor === Error
            ? e.message
            : "Cannot load renewals. Try again.",
        );
    });
    return () => controller.abort();
  }, [branch, stack]);
  function go(next: Cursor[]) {
    set(undefined);
    fail("");
    page(next);
  }
  return (
    <section className="panel">
      <div className="flex flex-wrap justify-between gap-2">
        <h2>Renewals</h2>
        <Button onClick={() => go([])}>Refresh</Button>
      </div>
      {error ? (
        <p role="alert">
          {error} <a href="/login">Account</a>
        </p>
      ) : !home ? (
        <p role="status">Loading renewals…</p>
      ) : (
        <>
          <p>
            Updated{" "}
            {new Date(home.asOf).toLocaleString("en-IN", {
              timeZone: home.zone,
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {home.zone}
          </p>
          <p className="front-follow">
            Follow-ups due ·{" "}
            {leads && home.metrics.followupsDue !== null ? (
              <a className="underline" href="/desk/leads">
                {home.metrics.followupsDue} · Open leads
              </a>
            ) : (
              "Unavailable"
            )}
          </p>
          {!home.rows.length && <p>No renewals due on this page.</p>}
          {home.rows.map((row) => (
            <button
              key={row.id}
              className="front-row"
              onClick={() => open(row.member)}
            >
              <strong>{row.member}</strong>
              <span>Ends {row.last} →</span>
            </button>
          ))}
          {!!stack.length && (
            <Button onClick={() => go(stack.slice(0, -1))}>Previous</Button>
          )}
          {home.next && (
            <Button onClick={() => go([...stack, home.next!])}>
              Next renewals
            </Button>
          )}
        </>
      )}
    </section>
  );
}
