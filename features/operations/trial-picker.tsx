import { useState, type FormEventHandler } from "react";
import { AccessDenied, operationsRequest } from "./request";

type Trial = {
  slug: string;
  subscription: string;
  code: string;
  trial_end: string;
};

export function TrialPicker({
  gym,
  denied,
  submit,
}: {
  gym: string;
  denied?: () => void;
  submit: FormEventHandler<HTMLFormElement>;
}) {
  const [rows, setRows] = useState<Trial[]>();
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, lock] = useState(false);
  const [selected, choose] = useState<Trial>();
  async function search(search: string, page: number) {
    lock(true);
    choose(undefined);
    setRows(undefined);
    setMessage("Finding trials…");
    try {
      const result = await operationsRequest<{ rows: Trial[] }>({
        op: "trialLookup",
        tab: "sales",
        search,
        page,
      });
      setRows(result.rows);
      setTerm(search);
      setPage(page);
      setMessage(result.rows.length ? "" : "No available trials found.");
    } catch (error) {
      if (error instanceof AccessDenied) denied?.();
      setMessage(error instanceof Error ? error.message : "Search failed.");
    } finally {
      lock(false);
    }
  }
  return (
    <details className="sa-trial">
      <summary>Link a trial</summary>
      <p className="mg-note">
        Only active gyms with an unexpired, unlinked trial appear.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search(String(new FormData(e.currentTarget).get("slug")), 0);
        }}
      >
        <label>
          Gym slug
          <input
            name="slug"
            maxLength={80}
            placeholder="All available trials"
            disabled={busy}
            onChange={() => {
              setRows(undefined);
              choose(undefined);
              setMessage("");
            }}
          />
        </label>
        <button disabled={busy} className="btn">
          Find trials
        </button>
      </form>
      <p role="status">{message}</p>
      {rows && (
        <>
          {rows.slice(0, 20).map((row) => (
            <button
              key={row.subscription}
              type="button"
              className="btn w-full mb-2"
              aria-pressed={selected === row}
              onClick={() => choose(row)}
            >
              {row.slug} · {row.code} · Ends{" "}
              {new Date(row.trial_end).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              IST
            </button>
          ))}
          {page > 0 && (
            <button className="btn" onClick={() => search(term, page - 1)}>
              Previous trials
            </button>
          )}
          {rows.length > 20 && (
            <button className="btn" onClick={() => search(term, page + 1)}>
              Next trials
            </button>
          )}
        </>
      )}
      {selected && (
        <form key={selected.subscription} onSubmit={submit}>
          <strong>
            Link {gym} to {selected.slug}?
          </strong>
          <p>
            Check the gym carefully. This link cannot be changed here. Paid
            status requires confirmed billing.
          </p>
          <input
            type="hidden"
            name="subscription"
            value={selected.subscription}
          />
          <label>
            Trial outcome
            <input name="outcome" required maxLength={400} />
          </label>
          <label>
            Trial follow-up (IST)
            <input type="datetime-local" name="due" max="9999-12-31T23:59" required />
          </label>
          <button className="btn primary">Confirm trial link</button>
        </form>
      )}
    </details>
  );
}
