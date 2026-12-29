import { useViewState } from "./view-state";
import { useEffect, useState, useId } from "react";
import {
  Info,
  MessagesSquare,
  Plus,
  RefreshCw,
  ArrowUpRight,
  Table2,
} from "lucide-react";
import {
  AttentionStrip,
  MetricCard,
  StatusBadge,
  DataUnavailable,
  LoadingSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/management/controls";
import { ActionMenu } from "@/components/management/shell";
import { Modal } from "@/components/ui/primitives";
import { period, readPlatform, readSales, readTickets } from "./analytics";
import "./overview.css";
import type { GymFilter } from "./platform";
import {
  Building2,
  CircleAlert,
  CirclePause,
  Repeat2,
  Timer,
  Wallet,
} from "lucide-react";

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
export function SubscriptionSummary({
  summary,
  overview = false,
  drill,
}: {
  summary: Record<string, number | null> | null;
  overview?: boolean;
  drill?: (filter: GymFilter) => void;
}) {
  const [info, show] = useState(false);
  return (
    <>
      <div className="mg-cards">
        <MetricCard
          label="Total gyms"
          onSelect={drill ? () => drill("all") : undefined}
          note={overview && "All registered gyms"}
          value={summary?.gyms}
          icon={Building2}
        />
        <MetricCard
          label={
            <>
              Current MRR
              <button
                className="sa-info"
                aria-label="How MRR is calculated"
                onClick={() => show(true)}
              >
                <Info />
              </button>
            </>
          }
          note={overview && "Monthly equivalent"}
          value={summary?.mrr == null ? null : money(summary.mrr)}
          icon={Wallet}
        />
        <MetricCard
          label="Active trials"
          onSelect={drill ? () => drill("trials") : undefined}
          note={overview && "Within trial period"}
          value={summary?.trials}
          icon={Timer}
        />
        <MetricCard
          label="Recurring gyms"
          note={overview && "Active mandates"}
          value={summary?.recurring}
          icon={Repeat2}
        />
      </div>
      <AttentionStrip title="Attention required">
        <div>
          <StatusBadge tone="warning">
            <CircleAlert aria-hidden />
          </StatusBadge>
          Past due<b>{summary?.pastDue ?? <DataUnavailable />}</b>
        </div>
        <div>
          <StatusBadge tone="critical">
            <CirclePause aria-hidden />
          </StatusBadge>
          {drill ? (
            <button className="sa-suspended" onClick={() => drill("suspended")}>
              Suspended
            </button>
          ) : (
            "Suspended"
          )}
          <b>{summary?.suspended ?? <DataUnavailable />}</b>
        </div>
        {overview && (
          <div>
            <StatusBadge>
              <MessagesSquare />
            </StatusBadge>
            Open tickets<b>{summary?.openTickets ?? <DataUnavailable />}</b>
          </div>
        )}
      </AttentionStrip>
      {info && (
        <Modal
          title="Current monthly recurring revenue"
          close={() => show(false)}
        >
          <p className="mg-note">
            MRR includes active paid mandates, including suspended gyms. Annual
            prices are divided by 12. Pending cancellations are excluded.
            Suspension blocks gym access and leaves billing unchanged.
          </p>
        </Modal>
      )}
    </>
  );
}

type Snapshot = ReturnType<typeof readPlatform>;
type Destination = "gyms" | "sales" | "support" | "tenants";
type Navigate = (
  view: Destination,
  ticket?: string,
  filter?: GymFilter,
) => void;

async function load(
  source: "dashboard" | "sales" | "support",
  length: number,
  signal: AbortSignal,
  denied: () => void,
) {
  const body =
    source === "dashboard"
      ? { action: source, view: "platform", range: period(length) }
      : { action: "operations", command: { op: "list", tab: source, page: 0 } };
  const response = await fetch("/api/access", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!signal.aborted && [401, 403].includes(response.status)) denied();
  if (!response.ok)
    throw Error(
      response.status === 429
        ? "Too many requests. Try again later."
        : "Unable to load data.",
    );
  const value: unknown = await response.json();
  return source === "dashboard"
    ? readPlatform(value, body.range!)
    : source === "sales"
      ? readSales(value)
      : readTickets(value);
}
type Sources = {
  dashboard: Snapshot;
  sales: ReturnType<typeof readSales>;
  support: ReturnType<typeof readTickets>;
};
function usePanel<K extends keyof Sources>(
  source: K,
  version: number,
  denied: () => void,
  length = 0,
) {
  const [retry, setRetry] = useState(0);
  const key = [version, length, retry].join("/");
  const [state, set] = useState<{
    key: string;
    data?: Sources[K];
    error?: string;
    asOf?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = setTimeout(() => {
      controller.abort();
      set((previous) => ({
        key,
        asOf: previous?.asOf,
        error: "Request timed out.",
      }));
    }, 20000);
    const timer = setTimeout(() => {
      load(source, length, signal, denied)
        .then((data) => {
          if (!signal.aborted)
            set({
              key,
              data: data as Sources[K],
              asOf: data && "asOf" in data ? data.asOf : undefined,
            });
        })
        .catch((error) => {
          if (!signal.aborted)
            set((previous) => ({
              key,
              asOf: previous?.asOf,
              error:
                error.message === "Too many requests. Try again later."
                  ? error.message
                  : "Unable to load data.",
            }));
        })
        .finally(() => clearTimeout(timeout));
    }, 0);
    return () => {
      clearTimeout(timeout);
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, length, source, denied]);
  const current = state?.key === key ? state : undefined;
  return {
    asOf: state?.asOf,
    data: current?.data,
    pending: !current,
    feedback: !current ? (
      <LoadingSkeleton />
    ) : current.error ? (
      <ErrorState>
        {current.error}{" "}
        <button className="btn" onClick={() => setRetry((n) => n + 1)}>
          Retry {source}
        </button>
      </ErrorState>
    ) : null,
  };
}

const ist = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const day = (iso: string) => ist.format(new Date(iso));
const stamp = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "medium",
});
function Daily({ days }: { days: Snapshot["days"] }) {
  return (
    <table className="sa-daily" aria-label="Daily registrations in IST">
      <thead>
        <tr>
          <th>Date · IST</th>
          <th>Registrations</th>
        </tr>
      </thead>
      <tbody>
        {days.map((d) => (
          <tr key={d.day}>
            <td>{day(d.day)}</td>
            <td>{d.registrations}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Chart({ days }: { days: Snapshot["days"] }) {
  const id = useId();
  const [index, inspect] = useState(days.length - 1);
  const [active, show] = useState(false);
  const max = Math.ceil(Math.max(...days.map((d) => d.registrations)) / 4) * 4;
  const x = (i: number) => (100 * i) / (days.length - 1);
  const y = (i: number) => 100 - (100 * days[i]!.registrations) / max;
  const line = days.map((_, i) => [x(i), y(i)].join(",")).join(" ");
  const label =
    day(days[index]!.day) +
    " · " +
    days[index]!.registrations +
    " registrations";
  return (
    <div className="sa-plot">
      {[0, 1, 2, 3, 4].map((n) => (
        <div key={n} className="sa-gridline" style={{ bottom: n * 25 + "%" }}>
          <span>{(n * max) / 4}</span>
        </div>
      ))}
      <svg
        aria-hidden="true"
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="var(--action)" stopOpacity=".21" />
            <stop offset="1" stopColor="var(--action)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          points={"0,100 " + line + " 100,100"}
          fill={"url(#" + id + ")"}
        />
        <polyline
          fill="none"
          stroke="var(--action)"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          points={line}
        />
      </svg>
      {active && (
        <>
          <span
            className="sa-dot"
            style={{ left: x(index) + "%", top: y(index) + "%" }}
          />
          <output>{label}</output>
        </>
      )}
      <input
        type="range"
        min={0}
        max={days.length - 1}
        value={index}
        aria-label="Inspect daily registrations"
        aria-valuetext={label}
        onChange={(e) => inspect(+e.target.value)}
        onPointerDown={() => show(true)}
        onFocus={() => show(true)}
        onBlur={() => show(false)}
        onPointerLeave={(e) => {
          if (e.target !== document.activeElement) show(false);
        }}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          show(true);
          inspect(
            Math.min(
              days.length - 1,
              Math.max(
                0,
                Math.round(
                  ((e.clientX - box.left) / box.width) * (days.length - 1),
                ),
              ),
            ),
          );
        }}
      />
      {[0, 1, 2, 3, 4, 5, 6].map((n) => (
        <span
          className={"sa-date " + (n % 3 ? "sa-extra" : "")}
          key={n}
          style={{ left: (n / 6) * 100 + "%" }}
        >
          {day(days[Math.round((n * (days.length - 1)) / 6)]!.day).slice(0, -5)}
        </span>
      ))}
    </div>
  );
}
function Registrations({ data, open }: { data: Snapshot; open: () => void }) {
  const m = data.metrics;
  return (
    <section className="mg-panel">
      <div className="sa-row">
        <h2>Daily gym registrations</h2>
        <button aria-label="Open registration table" onClick={open}>
          <Table2 />
        </button>
      </div>
      <p className="mg-note">
        {day(data.from)} – {day(data.to)} · IST
      </p>
      <div className="sa-counts">
        <div>
          <strong>{m.registrations}</strong>Registrations
        </div>
        <div>
          <strong>{m.conversions}</strong>Paid conversions
        </div>
      </div>
      {m.registrations ? (
        <Chart days={data.days} />
      ) : (
        <EmptyState>No registrations in this period.</EmptyState>
      )}
      <p className="mg-note">
        Observed failed invoices ·{" "}
        {m.observedFailedInvoices ?? <DataUnavailable />}
      </p>
    </section>
  );
}
function Heading({ title, open }: { title: string; open: () => void }) {
  return (
    <div className="sa-row">
      <h2>{title}</h2>
      <button aria-label={"View " + title} onClick={open}>
        View <ArrowUpRight />
      </button>
    </div>
  );
}
export function Overview({
  denied,
  navigate,
}: {
  denied: () => void;
  navigate: Navigate;
}) {
  const [{ length, revision }, change] = useViewState("period", { length: 30, revision: 0 });
  const [version, refresh] = useState(0);
  const [all, show] = useState(false);
  const dashboard = usePanel("dashboard", version + revision, denied, length);
  const sales = usePanel("sales", version, denied);
  const support = usePanel("support", version, denied);
  const data = dashboard.data;
  const maximum = Math.max(1, ...(sales.data ?? []).map((s) => s.count));
  const recent = data?.days.slice().reverse();
  const open = () => show(true);
  return (
    <div className="sa-home">
      <div className="mg-title">
        <div>
          <h1>Platform Overview</h1>
          <p className="mg-note" role="status">
            Current snapshot
            {dashboard.asOf &&
              " · Last updated " +
                stamp.format(new Date(dashboard.asOf)) +
                " IST"}
          </p>
        </div>
        <div className="sa-actions">
          <button
            className="btn"
            aria-label="Refresh overview"
            disabled={dashboard.pending || sales.pending || support.pending}
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw />
          </button>
          <select
            aria-label="Analytics period"
            value={length}
            onChange={(e) =>
              change({ length: +e.target.value, revision: revision + 1 })
            }
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <ActionMenu
            label="Quick actions"
            trigger={
              <>
                <Plus />
                Quick actions
              </>
            }
          >
            {(["tenants", "sales", "support"] as const).map((v, i) => (
              <button key={v} onClick={() => navigate(v)}>
                {["Review subscriptions", "Open sales", "Open support"][i]}
              </button>
            ))}
          </ActionMenu>
        </div>
      </div>
      {dashboard.feedback}
      {data && (
        <SubscriptionSummary
          overview
          drill={(filter) => navigate("gyms", undefined, filter)}
          summary={data.metrics}
        />
      )}
      <div className="sa-panels">
        {data && <Registrations data={data} open={open} />}
        <section className="mg-panel">
          <Heading title="Sales overview" open={() => navigate("sales")} />
          <p className="mg-note">Current leads by stage</p>
          {sales.feedback ??
            (sales.data === null ? (
              <DataUnavailable />
            ) : sales.data?.length ? (
              <div className="sa-bars">
                {sales.data.map(({ stage, count }) => (
                  <div key={stage}>
                    <span className="capitalize">{stage}</span>
                    <div>
                      <div style={{ width: (100 * count) / maximum + "%" }} />
                    </div>
                    <b>{count}</b>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState>No sales leads yet.</EmptyState>
            ))}
        </section>
        <section className="mg-panel">
          <Heading title="Support overview" open={() => navigate("support")} />
          {support.feedback ??
            (support.data?.length ? (
              <table aria-label="Recently updated tickets">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Gym</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {support.data.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <button
                          className="sa-ticket"
                          onClick={() => navigate("support", t.id)}
                        >
                          {t.subject}
                        </button>
                      </td>
                      <td>{t.slug}</td>
                      <td>
                        <StatusBadge tone={t.closed ? "neutral" : "positive"}>
                          {t.closed ? "Closed" : "Open"}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState>No support tickets yet.</EmptyState>
            ))}
        </section>
        {recent && (
          <section className="mg-panel">
            <Heading title="Daily registration summary" open={open} />
            <Daily days={recent.slice(0, 3)} />
          </section>
        )}
      </div>
      <p className="mg-note">
        Only registrations, paid conversions and observed invoice failures use
        the selected period. All other figures are current.
      </p>
      {all && recent && (
        <Modal title="Daily gym registrations" close={() => show(false)}>
          <Daily days={recent} />
        </Modal>
      )}
    </div>
  );
}
