"use client";
import { DeskShell } from "@/components/ui/desk-shell";
import { useEffect, useState } from "react";
import { Button, Field } from "@/components/ui/primitives";
import type { Desk, Plan } from "./schema";

async function request(branch: string, command: object) {
  const response = await fetch("/api/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action: "contracts", branch, command }),
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "Schedule changed or start date conflicts. Refresh and check the latest period."
        : response.status === 404
          ? "No active member found for this number."
          : response.status === 400
            ? "Check the plan, dates and required fields."
            : response.status === 429
              ? "Too many requests. Please try later."
              : "Check your sign-in, branch access and trial.",
    );
  return response.json();
}
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const describe = (p: Plan) =>
  p.code +
  " · v" +
  p.revision +
  " · " +
  p.duration +
  " " +
  (p.duration === 1 ? p.unit.slice(0, -1) : p.unit) +
  " · " +
  money.format(p.price / 100);
const problem = (e: unknown) =>
  e instanceof TypeError
    ? "Check your connection and retry."
    : e instanceof Error
      ? e.message
      : "Request failed.";
export default function Memberships() {
  return <DeskShell title="Memberships" Workspace={Workspace} />;
}
function Workspace({ branch }: { branch: string }) {
  const [data, setData] = useState<Desk>();
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const current = data?.plans.find((p) => p.code === code);
  useEffect(() => {
    let active = true;
    request(branch, { op: "list" })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) setError(problem(e));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [branch]);
  async function run(search: string, command?: object) {
    if (busy) return;
    setBusy(true);
    setNote("");
    setError("");
    try {
      if (command) {
        await request(branch, command);
        setNote("Saved. Refresh to confirm the latest schedule.");
      }
      setData(undefined);
      setNumber(search);
      setData(
        await request(branch, { op: "list", number: search || undefined }),
      );
      if (command) setNote("Saved successfully.");
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  const target = { member: data?.member, revision: data?.revision };
  const periods = data?.periods ?? [];
  const latest = periods.find((p) => p.status !== "cancelled");
  return (
    <>
      <div aria-live="polite">{busy ? "Loading…" : note}</div>
      {error && (
        <div role="alert">
          {error}{" "}
          <Button disabled={busy} onClick={() => run(number)}>
            Refresh
          </Button>
        </div>
      )}
      <fieldset disabled={busy} className="grid gap-5 min-w-0">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              String(new FormData(e.currentTarget).get("number"))
                .trim()
                .toUpperCase(),
            );
          }}
        >
          <Field
            id="number"
            label="Member number"
            name="number"
            required
            maxLength={32}
            placeholder="M-001"
          />
          <Button className="primary" type="submit">
            Find member
          </Button>
        </form>
        {data && (
          <>
            {data.member && (
              <section className="panel">
                <h2>
                  {data.name} · {number}
                </h2>
                <p>
                  Only paid or credit-approved periods allow access. Open
                  Finance to issue an invoice and record payment.
                </p>
                {!periods.length && (
                  <p>No periods yet. Choose a plan to begin.</p>
                )}
                {latest?.status !== "pending" && data.plans.length > 0 && (
                  <form
                    key={data.member}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fields = new FormData(e.currentTarget);
                      run(number, {
                        op: "start",
                        ...target,
                        plan: fields.get("plan"),
                        start: fields.get("start") || undefined,
                      });
                    }}
                  >
                    <label>
                      Plan
                      <select name="plan">
                        {data.plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {describe(p)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {(!latest || latest.status === "expired") && (
                      <Field
                        id="start"
                        name="start"
                        label="Start date (defaults to today)"
                        type="date"
                        min={data.today}
                      />
                    )}
                    <Button type="submit" className="primary">
                      {latest ? "Request renewal" : "Request membership"}
                    </Button>
                  </form>
                )}
                {periods.map((p) => (
                  <article key={p.id}>
                    <div className="row flex-wrap">
                      <h3>{describe(p.terms)}</h3>
                      <strong>{p.status}</strong>
                    </div>
                    <p>
                      {p.start_date} through {p.last_day}
                      {p.cancelled_on ? " · Cancelled " + p.cancelled_on : ""}
                      {p.status === "frozen" ? " · Resumes " + p.resumes : ""}
                    </p>
                    <p>History · {p.events.join(" → ")}</p>
                    {p.status !== "cancelled" &&
                      p.status !== "expired" &&
                      (latest === p ||
                        ["active", "frozen"].includes(p.status)) && (
                        <details>
                          <summary>Manage period</summary>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const fields = new FormData(e.currentTarget);
                              const op = fields.get("op");
                              run(number, {
                                ...target,
                                id: p.id,
                                reason: fields.get("reason"),
                                op,
                                days:
                                  op === "freeze"
                                    ? Number(fields.get("days"))
                                    : undefined,
                              });
                            }}
                          >
                            <label>
                              Action
                              <select name="op">
                                {p.status === "active" && (
                                  <option value="freeze">Freeze today</option>
                                )}
                                {p.status === "frozen" && (
                                  <option value="resume">Resume today</option>
                                )}
                                {latest === p && (
                                  <option value="cancel">Cancel today</option>
                                )}
                              </select>
                            </label>
                            {p.status === "active" && (
                              <Field
                                id={"days" + p.id}
                                label="Days if freezing"
                                type="number"
                                name="days"
                                min={1}
                                max={90}
                                defaultValue={5}
                              />
                            )}
                            <Field
                              id={"reason" + p.id}
                              label="Reason"
                              name="reason"
                              required
                              maxLength={200}
                            />
                            <Button type="submit">Apply change</Button>
                          </form>
                        </details>
                      )}
                  </article>
                ))}
              </section>
            )}
            <section className="panel">
              <h2>Branch plans</h2>
              {!data.plans.length && (
                <p>
                  {data.manage
                    ? "Create the first plan below."
                    : "Ask the owner to create a plan."}
                </p>
              )}
              {data.plans.map((p) => (
                <p key={p.id}>{describe(p)}</p>
              ))}
              {data.manage && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = new FormData(e.currentTarget);
                    run(number, {
                      op: "plan",
                      code,
                      revision: current?.revision ?? 0,
                      unit: fields.get("unit"),
                      duration: Number(fields.get("duration")),
                      price: Math.round(Number(fields.get("price")) * 100),
                    });
                  }}
                >
                  <Field
                    label="Plan code"
                    id="code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                    pattern="[A-Z0-9_\-]+"
                    maxLength={24}
                  />
                  <Field
                    label="Duration"
                    id="duration"
                    type="number"
                    name="duration"
                    min={1}
                    max={1825}
                    required
                  />
                  <label>
                    Unit
                    <select name="unit">
                      <option value="months">Months (up to 60)</option>
                      <option value="days">Days (up to 1825)</option>
                    </select>
                  </label>
                  <Field
                    label="Price (₹)"
                    id="price"
                    type="number"
                    name="price"
                    min="0.01"
                    max="10000000"
                    step="0.01"
                    required
                  />
                  <Button type="submit">
                    {current
                      ? "Publish version " + (current.revision + 1)
                      : "Create plan"}
                  </Button>
                </form>
              )}
            </section>
          </>
        )}
      </fieldset>
    </>
  );
}
