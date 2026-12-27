import { Clock, Inbox, Send, CircleHelp } from "lucide-react";
import {
  DataUnavailable,
  MetricCard,
  StatusBadge,
} from "@/components/management/controls";
import type { Snapshot } from "../email-center";

const time = (v: string | null) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Not recorded";
const states = {
  ready: ["Capacity available", "positive"],
  low: ["At least 80% reserved", "warning"],
  paused: ["Sending paused", "neutral"],
  expired: ["Allocation expired", "critical"],
  exhausted: ["Allocation exhausted", "critical"],
} as const;

function Reservations({
  label,
  used,
  cap,
}: {
  label: string;
  used: number;
  cap: number;
}) {
  return (
    <div className="grid gap-2">
      <div className="pc-row">
        <strong>{label}</strong>
        <span>
          {used.toLocaleString("en-IN")} / {cap.toLocaleString("en-IN")}
        </span>
      </div>
      {cap > 0 ? (
        <>
          <progress
            className="w-full"
            aria-label={label + " reserved"}
            value={Math.min(used, cap)}
            max={cap}
          />
          <p className="mg-note">
            {Math.max(0, cap - used).toLocaleString("en-IN")} unreserved
          </p>
        </>
      ) : (
        <p className="mg-note">No allocation</p>
      )}
    </div>
  );
}

export function MailMonitor({ data }: { data: Snapshot }) {
  const c = data.capacity;
  const status = c && states[c.status];
  return (
    <>
      <div className="pc-row">
        <h2>Queue health</h2>
        <span className="mg-note">All gyms · Read only · IST</span>
      </div>
      <div className="mg-cards">
        <MetricCard icon={Inbox} label="Queued" value={data.queued} />
        <MetricCard icon={Clock} label="Due now" value={data.due} />
        <MetricCard
          icon={Send}
          label="Sending"
          value={data.sending}
          note={data.stale + " expired leases"}
        />
        <MetricCard
          icon={CircleHelp}
          label="Uncertain"
          value={data.uncertain}
        />
      </div>
      <div className="sa-monitor">
        <article className="grid content-start gap-4">
          <div className="pc-row">
            <h2>Reserved attempts</h2>
            {status && <StatusBadge tone={status[1]}>{status[0]}</StatusBadge>}
          </div>
          {c && status ? (
            <>
              <Reservations
                label="Last 24 hours"
                used={c.day_used}
                cap={c.daily_cap}
              />
              <Reservations
                label="Last 31 days"
                used={c.month_used}
                cap={c.monthly_cap}
              />
              <p className="mg-note">
                Allocation expiry · {time(c.expires_at)}
              </p>
            </>
          ) : (
            <DataUnavailable />
          )}
        </article>
        <article>
          <div className="pc-row">
            <h2>Automation</h2>
            <StatusBadge tone={data.incident ? "critical" : "neutral"}>
              {data.incident ? "Open incident" : "No open incident"}
            </StatusBadge>
          </div>
          <dl className="pc-terms">
            <div>
              <dt>Last check</dt>
              <dd>{time(data.checked)}</dd>
            </div>
            <div>
              <dt>Scheduler started</dt>
              <dd>{time(data.started)}</dd>
            </div>
            <div>
              <dt>Last completion</dt>
              <dd>{time(data.completed)}</dd>
            </div>
          </dl>
          {data.expired && (
            <StatusBadge tone="warning">Scheduler lease expired</StatusBadge>
          )}
        </article>
      </div>
      <article className="grid gap-3">
        <h2>Delivery · Jobs created in the last 30 days</h2>
        <p>
          {data.usage} accepted by provider · {data.delivered} delivered ·{" "}
          {data.failed} failed or blocked
        </p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(data.outcomes).map(([key, count]) => (
            <StatusBadge key={key} tone="neutral">
              {key.replaceAll("_", " ")} · {count}
            </StatusBadge>
          ))}
          {!Object.keys(data.outcomes).length && (
            <p className="mg-note">No email activity yet.</p>
          )}
        </div>
      </article>
    </>
  );
}
