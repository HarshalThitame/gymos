import { useEffect, useRef, useState } from "react";
import { Layers, RefreshCw, History, ArrowRight } from "lucide-react";
import {
  ConfirmationDialog,
  DetailDrawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/management/controls";
import { AccessDenied, operationsRequest } from "./request";
import {
  fields,
  inr,
  labels,
  revision,
  type Plan,
  type Terms,
} from "./pricing";
import "./catalog.css";

type Catalog = { rows: Plan[] };
const name = (p: Plan) => p.code.charAt(0).toUpperCase() + p.code.slice(1);
const price = (key: keyof Terms) => key === "monthly" || key === "annual";
function format(terms: Terms, key: keyof Terms) {
  const value = terms[key];
  return price(key)
    ? inr(value)
    : key === "cap"
      ? value.toLocaleString("en-IN")
      : value + " " + (value === 1 ? "day" : "days");
}
function Compare({ plan, next }: { plan: Plan; next?: Terms }) {
  return (
    <dl className="pc-terms">
      {fields.map((k) => (
        <div key={k}>
          <dt>{labels[k]}</dt>
          <dd>
            {format(plan, k)}
            {next && next[k] !== plan[k] && (
              <strong>
                <span className="sr-only"> becomes </span>
                <ArrowRight aria-hidden />
                {format(next, k)}
              </strong>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Editor({
  plan,
  close,
  denied,
  done,
  refresh,
}: {
  plan: Plan;
  close: () => void;
  denied: () => void;
  done: (data: Catalog) => void;
  refresh: () => void;
}) {
  const [values, edit] = useState({
    monthly: (plan.monthly / 100).toFixed(2),
    annual: (plan.annual / 100).toFixed(2),
    cap: String(plan.cap),
    graceDays: String(plan.graceDays),
  });
  const [reason, note] = useState("");
  const [review, show] = useState(false);
  const [saving, lock] = useState(false);
  const [error, fail] = useState("");
  const pending = useRef(false);
  const cmd = revision(plan, values, reason);
  async function publish() {
    if (!cmd || pending.current || !review) return;
    pending.current = true;
    lock(true);
    try {
      const data = await operationsRequest<Catalog>(
        cmd,
        AbortSignal.timeout(20000),
      );
      const successor = data.rows.find(
        (p) =>
          p.available &&
          p.code === plan.code &&
          p.revision === plan.revision + 1,
      );
      if (!successor || fields.some((k) => cmd[k] !== successor[k]))
        throw Error("Could not confirm the published version.");
      done(data);
    } catch (e) {
      if (e instanceof AccessDenied) return denied();
      fail(e instanceof Error ? e.message : "Could not confirm publication.");
      lock(false);
    }
  }
  return (
    <div
      onKeyDownCapture={(e) => {
        if (saving && e.key === "Escape") e.preventDefault();
      }}
    >
      {review && cmd ? (
        <ConfirmationDialog
          title={"Publish " + name(plan) + " v" + (plan.revision + 1) + "?"}
          close={() => {
            if (!saving) close();
          }}
        >
          <p className="mg-note">
            New offers change immediately. Existing subscriptions, trials and
            mandates keep their terms.
          </p>
          <Compare plan={plan} next={cmd} />
          <p>
            <b>Audit reason</b> · {cmd.reason}
          </p>
          <p className="pc-warning">
            Confirm matching monthly and annual provider plans are configured
            for the new version. Missing mappings disable checkout.
          </p>
          {error ? (
            <>
              <ErrorState>{error}</ErrorState>
              <button className="btn" onClick={refresh}>
                Reload plans
              </button>
            </>
          ) : (
            <div className="pc-row">
              <button
                className="btn"
                disabled={saving}
                onClick={() => show(false)}
              >
                Back
              </button>
              <button
                className="btn primary"
                disabled={saving}
                onClick={publish}
              >
                {saving ? "Publishing…" : "Publish version"}
              </button>
            </div>
          )}
        </ConfirmationDialog>
      ) : (
        <DetailDrawer title={"Revise " + name(plan)} close={close}>
          <p className="mg-note">
            Current version {plan.revision} · Prices in INR
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (cmd) show(true);
            }}
          >
            {fields.map((k) => (
              <label key={k}>
                {labels[k]}
                {price(k) ? " (₹)" : k === "graceDays" ? " (days)" : ""}
                <input
                  required
                  inputMode={price(k) ? "decimal" : "numeric"}
                  maxLength={price(k) ? 10 : 7}
                  value={values[k]}
                  onChange={(e) => edit({ ...values, [k]: e.target.value })}
                />
              </label>
            ))}
            <p className="mg-note">
              ₹1 to ₹10,00,000 with up to two decimal places. Member limit
              1–10,00,000. Grace 0–30 whole days from paid expiry for eligible
              past-due mandates.
            </p>
            <label>
              Audit reason
              <textarea
                required
                minLength={5}
                maxLength={200}
                rows={3}
                value={reason}
                onChange={(e) => note(e.target.value)}
              />
            </label>
            <p className="mg-note">
              Change at least one term and enter a reason of 5–200 characters.
            </p>
            <div className="pc-row">
              <button type="button" className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary" disabled={!cmd}>
                Review changes
              </button>
            </div>
          </form>
        </DetailDrawer>
      )}
    </div>
  );
}
export function Pricing({ denied }: { denied: () => void }) {
  const [version, reload] = useState(0);
  const [data, set] = useState<Catalog>();
  const [error, fail] = useState("");
  const [target, edit] = useState<Plan>();
  const [saved, say] = useState("");
  function refresh() {
    edit(undefined);
    set(undefined);
    fail("");
    say("");
    reload((v) => v + 1);
  }
  useEffect(() => {
    const c = new AbortController();
    operationsRequest<Catalog>(
      { op: "catalog", tab: "catalog" },
      AbortSignal.any([c.signal, AbortSignal.timeout(20000)]),
    )
      .then((result) => {
        if (!c.signal.aborted) set(result);
      })
      .catch((e) => {
        if (c.signal.aborted) return;
        if (e instanceof AccessDenied) denied();
        else
          fail(
            e.name === "TimeoutError"
              ? "Request timed out. Refresh to retry."
              : e.message,
          );
      });
    return () => c.abort();
  }, [version, denied]);
  const current = data?.rows
    .filter((p) => p.available)
    .sort((a, b) => a.cap - b.cap);
  const history = data?.rows.filter((p) => !p.available);
  return (
    <div className="pc">
      <PageHeader title="Plans & pricing">
        <button className="btn" disabled={!data && !error} onClick={refresh}>
          <RefreshCw />
          Refresh
        </button>
      </PageHeader>
      {saved && <Toast dismiss={() => say("")}>{saved}</Toast>}
      {error ? (
        <ErrorState>{error}</ErrorState>
      ) : !data ? (
        <LoadingSkeleton />
      ) : (
        <>
          <p className="mg-note">Current offers for new subscriptions · INR</p>
          <div className="pc-grid">
            {current?.length ? (
              current.map((p) => (
                <section className="mg-panel" key={p.id}>
                  <div className="pc-row">
                    <h2>
                      <span className="mg-tile">
                        <Layers />
                      </span>
                      {name(p)}
                    </h2>
                    <StatusBadge>v{p.revision}</StatusBadge>
                  </div>
                  <p className="pc-price">
                    <strong>{inr(p.monthly)}</strong> / month
                  </p>
                  <p className="mg-note">{inr(p.annual)} / year</p>
                  <dl className="pc-terms">
                    {(["cap", "graceDays"] as const).map((k) => (
                      <div key={k}>
                        <dt>{labels[k]}</dt>
                        <dd>{format(p, k)}</dd>
                      </div>
                    ))}
                  </dl>
                  {["starter", "growth", "professional"].includes(p.code) && (
                    <button
                      className="btn"
                      aria-label={"Revise plan for " + name(p)}
                      onClick={() => edit(p)}
                    >
                      Revise plan <ArrowRight />
                    </button>
                  )}
                </section>
              ))
            ) : (
              <EmptyState>No current offers.</EmptyState>
            )}
          </div>
          <section className="mg-panel">
            <h2>
              <History />
              Version history
            </h2>
            <p className="mg-note">
              Existing agreements keep the price and limits of their original
              version.
            </p>
            {history?.length ? (
              history.map((p) => (
                <details key={p.id}>
                  <summary>
                    {name(p)} · v{p.revision} · Retired
                  </summary>
                  <Compare plan={p} />
                </details>
              ))
            ) : (
              <p className="pc-empty">No retired versions.</p>
            )}
          </section>
        </>
      )}
      {target && (
        <Editor
          key={target.id}
          plan={target}
          denied={denied}
          close={() => edit(undefined)}
          refresh={refresh}
          done={(result) => {
            set(result);
            say(name(target) + " v" + (target.revision + 1) + " published.");
            edit(undefined);
          }}
        />
      )}
    </div>
  );
}
