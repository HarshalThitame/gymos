"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Field, Feedback, DataTable } from "@/components/ui/primitives";
import {
  keys,
  metrics,
  range,
  totals,
  type Report,
  type Metric,
} from "./schema";
import type { DeskBranch } from "@/components/ui/desk-access";
import OwnerToday from "../dashboard/owner";
import "./reports.css";

const money = new Intl.NumberFormat("en-IN", {
  currency: "INR",
  style: "currency",
});
const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const count = (k: Metric) => k === "visits" || k === "renewals";
const display = (k: Metric, value: number) =>
  count(k) ? value.toLocaleString("en-IN") : money.format(value / 100);
const label = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export default function Reports() {
  return <DeskShell title="Reports" Workspace={Workspace} />;
}
export function Overview() {
  return <DeskShell title="Overview" Workspace={Summary} />;
}
function Summary({ branch, access }: { branch: string; access: DeskBranch }) {
  if (access.roles.includes("owner")) return <OwnerToday branch={branch} />;
  return <Workspace branch={branch} overview />;
}
type Filter = { from: string; to: string };
function Workspace({ branch, overview }: { branch: string; overview?: boolean }) {
  const [query, setQuery] = useState<{ range?: Filter }>(() => {
    if (overview || typeof window === "undefined") return {};
    const params = new URLSearchParams(window.location.search);
    if (params.get("branch") !== branch) return {};
    const parsed = range.safeParse({ from: params.get("from"), to: params.get("to") });
    return parsed.success ? { range: parsed.data } : {};
  });
  const [result, setResult] = useState<{ report?: Report; error?: string }>({});
  const [invalid, setInvalid] = useState(false);
  const [metric, setMetric] = useState<Metric>("net");
  const { report, error } = result;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const r = await fetch("/api/access", {
          method: "POST",
          cache: "no-store",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reports", branch, ...query }),
        });
        if (!r.ok)
          throw Error(
            r.status === 429
              ? "Request limit reached. Try again later."
              : r.status === 403
                ? "Check your branch permissions and active trial."
                : "Unable to load this period.",
          );
        const data: Report = await r.json();
        if (!controller.signal.aborted) setResult({ report: data });
      } catch (e) {
        if (!controller.signal.aborted)
          setResult({
            error:
              e instanceof TypeError
                ? "Check your connection and retry."
                : (e as Error).message,
          });
      }
    }
    void load();
    return () => controller.abort();
  }, [branch, query]);
  function change(next: { range?: Filter }) {
    setInvalid(false);
    setResult({});
    setQuery(next);
  }
  if (error)
    return (
      <div role="alert">
        {error} <Button onClick={() => change({ ...query })}>Retry</Button>{" "}
        <Button onClick={() => change({})}>Last 7 days</Button>
      </div>
    );
  if (!report) return <Feedback state="Loading" />;
  const { days } = report;
  const first = days[0]!.day;
  const last = days.at(-1)!.day;
  const aggregate = totals(days);
  if (overview) {
    const today = days.find((day) => day.day === report.today);
    return (
      <div className="reports grid min-w-0 gap-4">
        <section className="panel">
          <h2>Today · {report.today}</h2>
          <p>{report.zone} · Current branch</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Net collections", today ? display("net", today.net) : "Unavailable"],
              ["Check-ins", today?.visits ?? "Unavailable"],
              ["Renewal starts", today?.renewals ?? "Unavailable"],
              ["Eligible members", report.eligible],
              ["Ending within 7 days", report.ending],
              ["Outstanding dues", money.format(report.dues / 100)],
            ].map(([name, value]) => (
              <article key={name}>
                <h3>{name}</h3>
                <strong className="text-2xl break-words">{value}</strong>
              </article>
            ))}
          </div>
          <p>Memberships and dues reflect the latest balances.</p>
          <Button onClick={() => change({})}>Refresh</Button>
        </section>
        <section className="panel">
          <h2>Last 7 days</h2>
          <p>{display("net", aggregate.net)} net · {aggregate.visits} check-ins</p>
          <Link className="btn primary" href="/desk/reports">View full reports</Link>
        </section>
      </div>
    );
  }
  const empty = keys.every((k) => aggregate[k] === 0);
  return (
    <div className="reports grid min-w-0 gap-4">
      <section className="panel">
        <h2>Branch performance</h2>
        <p>
          {first} – {last} · {report.zone} · Both dates included
        </p>
        <form key={first + last}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const dates = range.safeParse({
              from: data.get("from"),
              to: data.get("to"),
            });
            if (!dates.success) {
              setInvalid(true);
              return;
            }
            change({ range: dates.data });
          }}
        >
          <Field
            type="date"
            required
            label="From"
            id="from"
            name="from"
            min="2000-01-01"
            max="2099-12-31"
            defaultValue={first}
          />
          <Field
            type="date"
            required
            label="Through"
            id="to"
            name="to"
            min="2000-01-01"
            max="2099-12-31"
            defaultValue={last}
          />
          <Button className="primary" type="submit">
            Apply dates
          </Button>
          <Button onClick={() => change({})}>Last 7 days</Button>
        </form>
        {invalid && (
          <div role="alert">
            Choose consecutive dates in order, up to 92 days.
          </div>
        )}
      </section>
      <section aria-label="Period totals" className="report-grid">
        {keys.map((k) => (
          <div className="panel" key={k}>
            <h3>{metrics[k]}</h3>
            <strong>{display(k, aggregate[k])}</strong>
          </div>
        ))}
      </section>
      <section className="panel min-w-0">
        <div className="row flex-wrap justify-between">
          <h2>Daily trend</h2>
          <select
            aria-label="Chart metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value as Metric)}
          >
            {keys.map((k) => (
              <option key={k} value={k}>
                {metrics[k]}
              </option>
            ))}
          </select>
        </div>
        <p>
          Net collections are receipts less refunds. Sales use original invoice
          values. Renewals count confirmed repeat periods on their start date.
        </p>
        {empty ? (
          <p role="status">
            No activity in this period. Try another date range.
          </p>
        ) : (
          <div className="trend" aria-hidden="true">
            <ResponsiveContainer width="100%" height={245} minWidth={0}>
              <BarChart
                data={days}
                accessibilityLayer={false}
                margin={{ top: 16, right: 12, left: 0, bottom: 2 }}
              >
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="day"
                  tickFormatter={label}
                  stroke="var(--muted)"
                  minTickGap={18}
                  tickLine={false}
                />
                <YAxis
                  width={72}
                  allowDecimals={false}
                  tickFormatter={(v) =>
                    count(metric)
                      ? compact.format(v)
                      : "₹" + compact.format(v / 100)
                  }
                  stroke="var(--muted)"
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine y={0} stroke="var(--muted)" />
                <Tooltip
                  cursor={{ fill: "var(--canvas)" }}
                  contentStyle={{
                    background: "var(--card)",
                    color: "var(--ink)",
                    borderColor: "var(--line)",
                  }}
                  formatter={(value) => display(metric, Number(value))}
                />
                <Bar
                  dataKey={metric}
                  name={metrics[metric]}
                  fill="var(--action)"
                  maxBarSize={48}
                  radius={4}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <details>
          <summary>Daily figures</summary>
          <div
            className="report-table"
            tabIndex={0}
            role="region"
            aria-label="Daily breakdown"
          >
            <DataTable
              label="Daily figures"
              headers={["Date", ...Object.values(metrics)]}
              rows={days.map((d) => [
                d.day,
                ...keys.map((k) => display(k, d[k])),
              ])}
            />
          </div>
        </details>
      </section>
      <section className="panel">
        <h2>Current position · {report.today}</h2>
        <p>
          These figures stay current across date filters. Ending contracts
          include periods with a renewal already booked.
        </p>
        <div className="report-grid">
          <div>
            Eligible members<strong>{report.eligible}</strong>
          </div>
          <div>
            Outstanding dues<strong>{money.format(report.dues / 100)}</strong>
          </div>
          <div>
            Last valid day in next 7 days, including today
            <strong>{report.ending}</strong>
          </div>
        </div>
        <div className="row flex-wrap mt-4">
          <Link href="/desk/memberships" className="btn">
            Review memberships
          </Link>
          <Link href="/desk/finance" className="btn">
            Open finance
          </Link>
        </div>
      </section>
    </div>
  );
}
