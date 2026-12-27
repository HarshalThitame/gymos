"use client";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import "./branch-controls.css";

export type Hours = {
  days: (string | null)[] | null;
  revision: number;
  zone: string;
};
const week = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function HoursEditor({
  hours,
  busy,
  save,
}: {
  hours: Hours;
  busy: boolean;
  save: (days: Hours["days"]) => void;
}) {
  const [days, setDays] = useState(() =>
    week.map((_, i) => {
      const range = hours.days?.[i];
      return {
        open: !!range,
        from: range?.slice(0, 5) ?? "",
        to: range?.slice(6) ?? "",
      };
    }),
  );
  function update(index: number, patch: Partial<(typeof days)[number]>) {
    setDays((old) => old.map((d, i) => (index === i ? { ...d, ...patch } : d)));
  }
  const invalid = days.findIndex((d) => d.open && d.from >= d.to && !!d.to);
  return (
    <section className="panel gc-hours">
      <div className="row flex-wrap">
        <h2>Working hours</h2>
        <strong>{hours.zone}</strong>
      </div>
      <p>
        {hours.days === null ? "No hours saved yet. " : ""}Select open days and
        enter one interval per day. These hours do not restrict attendance or
        change published website hours.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (invalid < 0)
            save(days.map((d) => (d.open ? d.from + "-" + d.to : null)));
        }}
      >
        {days.map((d, i) => (
          <div className="gc-day" key={week[i]}>
            <label>
              <input
                type="checkbox"
                checked={d.open}
                disabled={busy}
                onChange={(e) => update(i, { open: e.target.checked })}
              />
              {week[i]}
            </label>
            {d.open ? (
              <>
                <label>
                  Opens
                  <input
                    required
                    disabled={busy}
                    aria-label={week[i] + " opens"}
                    type="time"
                    value={d.from}
                    onChange={(e) => update(i, { from: e.target.value })}
                  />
                </label>
                <label>
                  Closes
                  <input
                    required
                    disabled={busy}
                    aria-label={week[i] + " closes"}
                    type="time"
                    value={d.to}
                    onChange={(e) => update(i, { to: e.target.value })}
                  />
                </label>
              </>
            ) : (
              <span>Closed</span>
            )}
          </div>
        ))}
        {invalid >= 0 && (
          <div role="alert">
            {week[invalid]} must close later on the same day.
          </div>
        )}
        <Button
          type="submit"
          className="primary"
          disabled={busy || invalid >= 0}
        >
          Save hours
        </Button>
      </form>
    </section>
  );
}

type Link = {
  assignment?: string;
  trainer?: string;
  start?: string;
  end?: string;
};
export function Assignments({
  trainers,
  request,
}: {
  trainers: { id: string; email: string }[];
  request: (command: object) => Promise<Link>;
}) {
  const [member, setMember] = useState("");
  const [record, setRecord] = useState<Link>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  async function run(command?: object) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    setError("");
    setRecord(undefined);
    try {
      if (command) {
        await request({ ...command, member });
        setStatus("Assignment updated.");
      }
      setRecord(await request({ op: "assignment", member }));
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Connection interrupted. Check the assignment before retrying."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  const assigned = trainers.find((t) => t.id === record?.trainer);
  return (
    <section className="panel gc-coaching">
      <h2>Trainer assignment</h2>
      <p>
        Growth and Professional · Access starts on the first date and stops
        before the end date. Trainer notes stay private.
      </p>
      {!trainers.length ? (
        <p>No active trainers in this branch.</p>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run();
            }}
          >
            <label>
              Member number
              <input
                required
                disabled={busy}
                value={member}
                maxLength={32}
                pattern="[A-Z0-9][A-Z0-9_\-]{0,31}"
                onChange={(e) => {
                  setMember(e.target.value.trim().toUpperCase());
                  setRecord(undefined);
                  setError("");
                  setStatus("");
                }}
              />
            </label>
            <Button disabled={busy} type="submit">
              Check assignment
            </Button>
          </form>
          <div role="status">{busy ? "Checking…" : status}</div>
          {error && <div role="alert">{error}</div>}
          {record && (
            <article>
              <h3>
                {member} ·{" "}
                {record.assignment
                  ? (assigned?.email ?? "Trainer unavailable")
                  : "No assignment"}
              </h3>
              {record.assignment && (
                <>
                  <p>
                    From {record.start} until {record.end} (exclusive).
                    Replacing this trainer ends their access immediately, even
                    for a later start.
                  </p>
                  <Button
                    onClick={() => {
                      if (
                        window.confirm(
                          "End trainer access for " + member + " now?",
                        )
                      )
                        void run({ op: "end", assignment: record.assignment });
                    }}
                  >
                    End assignment
                  </Button>
                </>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (String(f.get("start")) >= String(f.get("end"))) {
                    setError("End date must be after the start date.");
                    return;
                  }
                  if (
                    record.assignment &&
                    !window.confirm(
                      "Replace the trainer for " +
                        member +
                        " and end existing access now?",
                    )
                  )
                    return;
                  void run({
                    op: "assign",
                    previous: record.assignment ?? null,
                    ...Object.fromEntries(f),
                  });
                }}
              >
                <label>
                  Branch trainer
                  <select name="trainer" required defaultValue="">
                    <option value="">Select trainer</option>
                    {trainers.map((t) => (
                      <option value={t.id} key={t.id}>
                        {t.email}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Start date
                  <input type="date" name="start" required />
                </label>
                <label>
                  End date (exclusive)
                  <input type="date" name="end" required />
                </label>
                <Button type="submit" className="primary">
                  {record.assignment ? "Replace trainer" : "Assign trainer"}
                </Button>
              </form>
            </article>
          )}
        </>
      )}
    </section>
  );
}
