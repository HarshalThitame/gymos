import { useEffect, useRef, useState, type FormEvent } from "react";
import { AccessDenied, operationsRequest } from "./request";
import { auditQuery } from "./schema";

type Cursor = { at: string; id: string };
type EventRow = Cursor & {
  label: string;
  body: string | null;
  operator: string | null;
};
type Kind = "gym" | "lead" | "ticket";
export function History({
  kind,
  id,
  denied,
}: {
  kind: Kind;
  id: string;
  denied?: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, show] = useState(false);
  const [stack, setStack] = useState<Cursor[]>([]);
  const [rows, setRows] = useState<EventRow[]>();
  const [error, fail] = useState("");
  const [retry, reload] = useState(0);
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    operationsRequest<{ rows: EventRow[] }>(
      { op: "history", tab: "records", kind, id, before: stack.at(-1) ?? null },
      abort.signal,
    )
      .then((data) => {
        if (!abort.signal.aborted) setRows(data.rows);
      })
      .catch((e) => {
        if (abort.signal.aborted) return;
        if (e instanceof AccessDenied) denied?.();
        fail(e.message);
      });
    return () => abort.abort();
  }, [kind, id, stack, open, retry, denied]);
  function change(next: Cursor[]) {
    if (open) {
      trigger.current?.focus({ preventScroll: true });
      trigger.current?.scrollIntoView({ block: "center" });
    }
    setRows(undefined);
    fail("");
    setStack(next);
  }
  const label = {
    gym: "Full access history",
    lead: "Full activity history",
    ticket: "Full conversation",
  }[kind];
  return (
    <div className="sa-history" data-expanded={open}>
      <button
        ref={trigger}
        type="button"
        className="btn"
        aria-expanded={open}
        onClick={() => {
          change([]);
          show(!open);
        }}
      >
        {open ? "Hide history" : label}
      </button>
      {open && (
        <section aria-label={label}>
          <p role="status" className="mg-note">
            {error ||
              (!rows
                ? "Loading history…"
                : rows.length
                  ? "Page " + (stack.length + 1) + " · Newest first · IST"
                  : "No history recorded.")}
          </p>
          {error && (
            <button
              className="btn"
              type="button"
              onClick={() => {
                fail("");
                reload((n) => n + 1);
              }}
            >
              Retry history
            </button>
          )}
          {rows?.slice(0, 20).map((row) => (
            <blockquote key={row.id}>
              <strong>
                {row.label === "tenants.suspend"
                  ? "Suspended"
                  : row.label === "tenants.restore"
                    ? "Restored"
                    : kind === "ticket" && row.label === "GYMOS"
                      ? "GYMCREST"
                      : row.label}
              </strong>
              {" · "}
              <time dateTime={row.at}>
                {new Date(row.at).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
              <p>{row.body}</p>
              {row.operator && (
                <p className="mg-note">Operator {row.operator}</p>
              )}
            </blockquote>
          ))}
          {rows && (
            <div className="pc-row">
              <button
                type="button"
                className="btn"
                disabled={!stack.length}
                onClick={() => change(stack.slice(0, -1))}
              >
                Newer
              </button>
              <button
                type="button"
                className="btn"
                disabled={rows.length <= 20}
                onClick={() => {
                  const last = rows[19];
                  if (last) change([...stack, { at: last.at, id: last.id }]);
                }}
              >
                Older
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export const emptyAudit = {
  search: "",
  action: "",
  operator: "",
  from: "",
  to: "",
};
export function AuditFilters({
  initial,
  apply,
  busy,
}: {
  initial: typeof emptyAudit;
  apply: (v: typeof emptyAudit) => void;
  busy: boolean;
}) {
  const [error, fail] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const query = auditQuery.safeParse(
      Object.fromEntries(new FormData(e.currentTarget)),
    );
    if (!query.success) {
      fail(
        "Check the operator UUID and make sure the end date is on or after the start date.",
      );
      return;
    }
    fail("");
    apply(query.data);
  }
  return (
    <form
      className="mg-panel sa-records"
      key={JSON.stringify(initial)}
      onSubmit={submit}
      onReset={() => {
        fail("");
        apply(emptyAudit);
      }}
    >
      <label>
        From (IST)
        <input name="from" defaultValue={initial.from} type="date" min="0001-01-01" max="9999-12-31" />
      </label>
      <label>
        To (IST)
        <input name="to" defaultValue={initial.to} type="date" min="0001-01-01" max="9999-12-31" />
      </label>
      <label>
        Action contains
        <input
          name="action" defaultValue={initial.action}
          maxLength={80}
          placeholder="e.g. tenants.restore"
        />
      </label>
      <label>
        Operator UUID
        <input name="operator" defaultValue={initial.operator} maxLength={36} placeholder="Exact operator ID" />
      </label>
      <label>
        Record, event ID or reason
        <input name="search" defaultValue={initial.search} maxLength={100} placeholder="Search text or ID" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" disabled={busy}>
          Apply filters
        </button>
        <button type="reset" className="btn" disabled={busy}>
          Reset
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
