import { ScanLine, Ticket, ReceiptText, CalendarCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dashboard } from "../dashboard/schema";
import type { History } from "../fitness/client";
import type { Portal } from "./schema";

type Summary = Extract<Dashboard, { view: "member" }>;
type Mine = Pick<History, "plans" | "trends" | "entries"> & { member: string };
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });
const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    amount / 100,
  );

function Home({ data, summary }: { data: Portal; summary: Summary }) {
  const { pass, remainingDates, dues } = summary.metrics;
  const latest = data.receipts[0];
  return (
    <div className="member-overview">
      <section className="digital-pass">
        <div>
          {data.gym} · {data.location}
        </div>
        <h2>{data.name}</h2>
        <div>Member {data.number}</div>
        <hr />
        <div className="row flex-wrap">
          <strong>{pass?.plan || "Membership"}</strong>
          <span>{pass?.status || "No pass yet"}</span>
        </div>
        {pass && (
          <p>
            {pass.status === "active" && (
              <strong>
                {remainingDates} {remainingDates === 1 ? "day" : "days"} left
                ·{" "}
              </strong>
            )}
            {date(pass.start)} – {date(pass.last)}
          </p>
        )}
      </section>
      <div className="member-actions">
        <Link prefetch={false} className="btn primary" href="/me/scan">
          <ScanLine aria-hidden />Scan for check-in
        </Link>
        <Link prefetch={false} className="btn" href="/me/pass">
          <Ticket aria-hidden />My pass
        </Link>
      </div>
      <section className="panel member-balance">
        <h2><ReceiptText aria-hidden />Outstanding dues</h2>
        <strong className="text-2xl">{money(dues)}</strong>
        <h2>Latest receipt</h2>
        {latest ? (
          <p>
            #{latest.receipt_no} · {date(latest.created_at)} ·{" "}
            {money(latest.amount)}
            {latest.refunded > 0 && (
              <small>Refunded {money(latest.refunded)}</small>
            )}
          </p>
        ) : (
          <p>No receipts yet.</p>
        )}
        <Link prefetch={false} className="btn" href="/me/receipts">
          View receipts
        </Link>
      </section>
      <Link prefetch={false} className="btn" href="/me/fitness">
        My plans and progress →
      </Link>
      <section className="panel">
        <h2><CalendarCheck aria-hidden />Recent visits · IST</h2>
        {data.visits.length ? (
          <ul>
            {data.visits.slice(0, 3).map((v) => (
              <li key={v.in_at}>
                {date(v.in_at)}{" "}
                <strong>{v.out_at ? "Completed" : "Checked in"}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p>No visits yet.</p>
        )}
        <Link prefetch={false} className="btn" href="/me/attendance">
          View attendance
        </Link>
      </section>
    </div>
  );
}

function Fitness({ mine }: { mine: Mine }) {
  const plans = mine.plans.filter((p) => p.published);
  const logs = mine.entries.filter((e) => e.current && e.metric === "workout");
  return (
    <>
      <section className="panel">
        <h2>Progress</h2>
        {mine.trends.length ? (
          <ul>
            {mine.trends
              .slice()
              .reverse()
              .map((t, i) => (
                <li key={i}>
                  <span className="capitalize">
                    {t.metric === "bodyFat" ? "Body fat" : t.metric}
                    <small>{date(t.day)}</small>
                  </span>
                  <strong>
                    {t.value} {t.unit}
                    {t.delta !== null && (
                      <small>
                        {t.delta > 0 ? "+" : ""}
                        {t.delta} {t.unit} since previous
                      </small>
                    )}
                  </strong>
                </li>
              ))}
          </ul>
        ) : (
          <p>No measurements recorded yet.</p>
        )}
        {logs.length > 0 && (
          <>
            <h2>Workout log</h2>
            <ul>
              {logs.map((e, i) => (
                <li key={i}>
                  <span>
                    {plans
                      .find((p) => p.id === e.plan)
                      ?.items?.find((it) => it.position === e.position)?.name ||
                      "Workout"}
                    <small>{date(e.day)}</small>
                  </span>
                  <strong>{e.reps?.join(" / ")} reps</strong>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {(["workout", "nutrition"] as const).map((kind) => {
        const revisions = plans.filter((p) => p.kind === kind);
        return (
          <section className="panel" key={kind}>
            <h2 className="capitalize">{kind}</h2>
            {revisions.length === 0 && <p>No published {kind} plan yet.</p>}
            {revisions.map((p, i) => (
              <details key={p.id} open={i === 0}>
                <summary>
                  From {date(p.effective)} · Revision {p.revision}
                </summary>
                {p.body && <p>{p.body}</p>}
                {p.items && (
                  <ol>
                    {p.items.map((it) => (
                      <li key={it.position}>
                        <span>
                          {it.position}. {it.name}
                          <small>{it.instructions}</small>
                        </span>
                        <strong>
                          {it.sets} sets × {it.reps} reps
                        </strong>
                      </li>
                    ))}
                  </ol>
                )}
              </details>
            ))}
          </section>
        );
      })}
    </>
  );
}

export default function MemberDetails({
  section,
  data,
}: {
  section: "home" | "fitness";
  data: Portal;
}) {
  const [result, setResult] = useState<Summary | Mine>();
  const [error, fail] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const payload =
        section === "home"
          ? { action: "dashboard", view: "member" }
          : { action: "fitness", command: { op: "mine" } };
      const response = await fetch("/api/access", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "X-Member-Session": data.session,
        },
        body: JSON.stringify({ ...payload, branch: data.branch }),
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Please wait before refreshing."
            : "Access unavailable. Refresh or sign in again.",
        );
      const value = await response.json();
      if (
        section === "home"
          ? value.view !== "member" || value.branch !== data.branch
          : value.member !== data.number
      )
        throw Error("Membership changed. Refresh to continue.");
      if (!controller.signal.aborted) setResult(value);
    }
    void load().catch((e) => {
      if (!controller.signal.aborted)
        fail(
          e instanceof TypeError
            ? "Cannot connect. Refresh to try again."
            : e.message,
        );
    });
    return () => controller.abort();
  }, [data, section]);
  if (error) return <p role="alert">{error}</p>;
  if (!result) return <p role="status">Loading {section}…</p>;
  return "view" in result ? (
    <Home data={data} summary={result} />
  ) : (
    <Fitness mine={result} />
  );
}
