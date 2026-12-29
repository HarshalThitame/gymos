"use client";
import { deskFetch } from "@/components/ui/desk-navigation";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Field, Feedback } from "@/components/ui/primitives";
import {
  paise,
  splitReceipt,
  type PeriodTotals,
  type Command,
  type Invoice,
  type Ledger,
} from "./schema";
import "./finance.css";

const formatter = new Intl.NumberFormat("en-IN", {
  currency: "INR",
  style: "currency",
});
const money = (n: number) => formatter.format(n / 100);
const stamp = (at: string) =>
  new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
class Rejected extends Error {}
async function request(branch: string, command: Command, key?: string, signal?: AbortSignal) {
  const response = await deskFetch({
    method: "POST",
    signal,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify({ action: "finance", branch, command }),
  });
  if (response.status >= 500) throw Error("Service unavailable");
  if (!response.ok)
    throw new Rejected(
      response.status === 409
        ? "Check the latest balance, reference and dates before retrying."
        : response.status === 404
          ? "Member or invoice unavailable."
          : response.status === 400
            ? "Check amounts, references and required fields."
            : response.status === 429
              ? "Request limit reached. Try again later."
              : "Check your sign-in, branch and trial.",
    );
  return response.json();
}
export default function Finance() {
  return <DeskShell title="Finance" Workspace={Workspace} />;
}

type Write = Exclude<Command, { op: "list" | "period" }>;
type Post = (c: Write) => void;
type Search = { number?: string; before?: number };
export function Workspace({ branch, selected }: { branch: string; selected?: string }) {
  const [data, setData] = useState<Ledger>();
  const [search, setSearch] = useState<Search>({number:selected});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState<{ command: Write; key: string }>();
  const sending = useRef(false);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    request(branch, { op: "list", number: selected }, undefined, controller.signal)
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Rejected
              ? e.message
              : "Unable to connect. Check your network.",
          );
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [branch, selected]);
  async function refresh(next: Search) {
    setSearch(next);
    setBusy(true);
    setError("");
    setData(undefined);
    try {
      setData(await request(branch, { op: "list", ...next }));
    } catch (e) {
      setError(
        e instanceof Rejected
          ? e.message
          : "Could not load the ledger. Retry when connected.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function post(command: Write, key = crypto.randomUUID() as string) {
    if (sending.current || busy) return;
    sending.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const outcome = await request(branch, command, key);
      setRetry(undefined);
      setNotice(
        command.op === "close"
          ? "Branch closed through " + command.month.slice(0, 7)
          : command.op === "payExpense"
            ? "Expense payment recorded."
            : outcome.receipt
              ? "Receipt #" +
                outcome.receipt +
                " posted · " +
                money(outcome.amount)
              : outcome.number
                ? "Invoice #" + outcome.number + " issued"
                : "Entry recorded.",
      );
      await refresh(search);
    } catch (e) {
      if (e instanceof Rejected) {
        if (selected) await refresh(search);
        setRetry(undefined);
        setError(e.message);
      } else {
        if (selected) await refresh(search);
        setRetry({ command, key });
        setError(
          "Could not confirm the result. Retry the same request to check it safely.",
        );
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  const invoices = data?.invoices ?? [];
  return (
    <>
      <div role="status">{busy ? "Loading…" : notice}</div>
      {error && (
        <div role="alert">
          {error}{" "}
          <Button
            disabled={busy}
            onClick={() =>
              retry ? post(retry.command, retry.key) : refresh(search)
            }
          >
            {retry ? "Retry request" : "Refresh"}
          </Button>
        </div>
      )}
      {!data && busy && <Feedback state="Loading" />}
      <fieldset
        className="finance grid gap-5 min-w-0"
        disabled={busy || !!retry}
      >
        {!selected && data?.summary && (
          <section>
            <h2>Branch totals · all time</h2>
            <div className="totals">
              {[
                ["Collections", data.summary.collected],
                ["Refunds", data.summary.refunded],
                ["Expenses incurred", data.summary.spent],
              ].map(([label, value]) => (
                <div className="panel" key={label}>
                  {label}
                  <strong>{money(Number(value))}</strong>
                </div>
              ))}
            </div>
          </section>
        )}
        {!selected && data?.summary && (
          <Reconciliation branch={branch} ledger={data} post={post} />
        )}
        {!selected && <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            setNotice("");
            refresh({
              number: String(new FormData(e.currentTarget).get("number"))
                .trim()
                .toUpperCase(),
            });
          }}
        >
          <Field
            id="finance-number"
            name="number"
            label="Member number"
            required
            maxLength={32}
            placeholder="M-001"
          />
          <Button type="submit" className="primary">
            Find account
          </Button>
        </form>}
        {data?.member && (
          <section className="panel">
            <div className="row flex-wrap">
              <h2>
                {data.name} · {search.number}
              </h2>
              <strong>Outstanding {money(data.outstanding ?? 0)}</strong>
            </div>
            {data.archived && (
              <p>Archived account. Restore the member before posting.</p>
            )}
            {data.pending && (
              <article>
                <h3>
                  {data.pending.terms.code} · {money(data.pending.terms.price)}
                </h3>
                <p>
                  Internal ledger ·{" "}
                  {data.pending.terms.inclusiveTax
                    ? "Included tax " +
                      money(data.pending.terms.inclusiveTax.paise) +
                      " (" +
                      data.pending.terms.inclusiveTax.bps / 100 +
                      "%)"
                    : "No tax policy recorded for this membership."}
                </p>
                <p>Pending membership · Starts {data.pending.start}</p>
                {data.pending.start < data.today ? (
                  <p>Cancel and reissue the past start date in Memberships.</p>
                ) : (
                  <Button
                    className="primary"
                    onClick={() =>
                      post({
                        op: "issue",
                        member: data.member!,
                        contract: data.pending!.id,
                        revision: data.pending!.revision,
                      })
                    }
                  >
                    Issue invoice
                  </Button>
                )}
              </article>
            )}
            {!invoices.length && (
              <p>
                No invoices here. Create a pending membership in Memberships to
                issue one.
              </p>
            )}
            <SplitPayment ledger={data} post={post} />
            {invoices.map((i) => (
              <InvoiceCard key={i.id} ledger={selected ? {...data, owner:false} : data} invoice={i} post={post} />
            ))}
            <div className="row flex-wrap">
              {search.before && (
                <Button onClick={() => refresh({ number: search.number })}>
                  Latest invoices
                </Button>
              )}
              {invoices.length === 25 && (
                <Button
                  onClick={() =>
                    refresh({ ...search, before: invoices.at(-1)!.number })
                  }
                >
                  Older invoices
                </Button>
              )}
            </div>
          </section>
        )}
        {!selected && data?.owner && (
          <section className="panel">
            <h2>Expenses</h2>
            <details>
              <summary>New expense</summary>
              <Entry
                title="Record expense"
                submit={(f) =>
                  post({
                    op: "expense",
                    category: f.category!,
                    amount: paise(f.amount!),
                    reference: f.reference!,
                    reason: f.reason!,
                    date: f.date!,
                    paidOn: f.paidOn || undefined,
                  })
                }
              >
                <label>
                  Category
                  <input name="category" required maxLength={50} />
                </label>
                <label>
                  Incurred on
                  <input
                    name="date"
                    type="date"
                    max={data.today}
                    defaultValue={data.today}
                    required
                  />
                </label>
                <Amount />
                <label>
                  Paid on (blank if unpaid)
                  <input type="date" name="paidOn" max={data.today} />
                </label>
                <Reference label="Evidence reference" />
                <Reason />
              </Entry>
            </details>
            {!data.expenses?.length && <p>No recorded expenses.</p>}
            {!!data.expenses?.length && (
              <p>Latest 25 expenses by incurred date</p>
            )}
            {data.expenses?.map((x) => (
              <article key={x.id}>
                <strong>
                  {money(x.amount)} · {x.name}
                </strong>
                <p>
                  {x.incurred_on} · {x.reason} · {x.evidence}
                </p>
                {x.paid_on ? (
                  <p>Paid on {x.paid_on}</p>
                ) : (
                  <details>
                    <summary>Unpaid · record payment date</summary>
                    <Entry
                      title="Mark as paid"
                      submit={(f) =>
                        post({
                          op: "payExpense",
                          expense: x.id,
                          paidOn: f.paidOn!,
                        })
                      }
                    >
                      <label>
                        Payment date
                        <input
                          name="paidOn"
                          type="date"
                          min={x.incurred_on}
                          max={data.today}
                          defaultValue={data.today}
                          required
                        />
                      </label>
                      <label className="confirmation">
                        <input type="checkbox" required />I verified this
                        expense was paid
                      </label>
                    </Entry>
                  </details>
                )}
              </article>
            ))}
          </section>
        )}
      </fieldset>
    </>
  );
}

function Entry({
  title,
  submit,
  children,
}: {
  title: string;
  submit: (f: Record<string, string>) => void;
  children: React.ReactNode;
}) {
  const [error, setError] = useState("");
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      submit(
        Object.fromEntries(new FormData(e.currentTarget)) as Record<
          string,
          string
        >,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check the form.");
    }
  }
  return (
    <form onSubmit={send}>
      {children}
      <Button type="submit" className="primary">
        {title}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
function Amount({
  max = 1000000000,
  signed = false,
}: {
  max?: number;
  signed?: boolean;
}) {
  return (
    <label>
      {signed ? "Signed change (₹)" : "Amount (₹)"}
      <input
        name="amount"
        type="number"
        step="0.01"
        min={signed ? -10000000 : 0.01}
        max={max / 100}
        required
      />
    </label>
  );
}
function Reason() {
  return (
    <label>
      Reason
      <input name="reason" required maxLength={200} />
    </label>
  );
}
function Reference({ label }: { label: string }) {
  return (
    <label>
      {label}
      <input name="reference" required maxLength={80} />
    </label>
  );
}

function InvoiceCard({
  invoice: i,
  ledger,
  post,
}: {
  invoice: Invoice;
  ledger: Ledger;
  post: Post;
}) {
  const target = {
    member: ledger.member!,
    invoice: i.id,
    revision: i.revision,
  };
  const owner = ledger.owner && !ledger.archived;
  return (
    <article>
      <div className="row flex-wrap">
        <h3>
          Invoice #{i.number} · {i.description}
        </h3>
        <strong>{i.status}</strong>
      </div>
      <p>
        {i.member_snapshot.name} · {i.member_snapshot.number} · Issued{" "}
        {stamp(i.created_at)}
      </p>
      <p>
        Issued {money(i.total)} · Net paid {money(i.net)} ·{" "}
        {i.credited ? "Credit due" : "Due"} {i.due_date}
      </p>
      <p>
        Recorded tax {money(i.tax)} · Internal ledger record. GST invoicing is
        unavailable.
      </p>
      <h3>Balance {money(i.due)}</h3>
      {i.payments.map((p) => (
        <article key={p.id}>
          <h4>
            Receipt #{p.receipt} · {money(p.total)}
          </h4>
          <p>
            {stamp(p.at)} · {p.method.toUpperCase()} · {p.reference} · Applied{" "}
            {money(p.amount)}
          </p>
          {i.refunds
            .filter((r) => r.allocation === p.id)
            .map((r) => (
              <p key={r.reference}>
                Refund {money(r.amount)} · {r.reference} · {r.reason} ·{" "}
                {stamp(r.at)}
              </p>
            ))}
          {owner && p.refundable > 0 && (
            <details>
              <summary>Record refund up to {money(p.refundable)}</summary>
              <p>
                Record money already returned. The balance reopens and access
                stays unchanged.
              </p>
              <Entry
                title="Post refund"
                submit={(f) =>
                  post({
                    op: "refund",
                    ...target,
                    allocation: p.id,
                    amount: paise(f.amount!),
                    reference: f.reference!,
                    reason: f.reason!,
                  })
                }
              >
                <Amount max={p.refundable} />
                <Reference label="Refund evidence" />
                <Reason />
              </Entry>
            </details>
          )}
        </article>
      ))}
      {i.adjustments.map((a, n) => (
        <p key={n}>
          Adjustment {money(a.amount)} · {a.reason} · {stamp(a.at)}
        </p>
      ))}
      {i.due > 0 && !ledger.archived && (
        <details>
          <summary>Record payment</summary>
          <Entry
            title="Post receipt"
            submit={(f) => {
              const amount = paise(f.amount!);
              post({
                op: "receive",
                member: target.member,
                method: f.method as "cash" | "bank" | "upi",
                amount,
                reference: f.reference!,
                confirmed: true,
                allocations: [{ invoice: i.id, revision: i.revision, amount }],
              });
            }}
          >
            <label>
              Method
              <select name="method">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank transfer</option>
              </select>
            </label>
            <Amount max={i.due} />
            <Reference label="Unique payment reference" />
            <label className="confirmation">
              <input type="checkbox" required />I verified receipt of funds
            </label>
          </Entry>
        </details>
      )}
      {owner && i.status === "pending" && i.due > 0 && (
        <details>
          <summary>Authorize credit</summary>
          <Entry
            title="Approve credit"
            submit={(f) =>
              post({ op: "credit", ...target, due: f.due!, reason: f.reason! })
            }
          >
            <label>
              Due date
              <input type="date" name="due" required min={ledger.today} />
            </label>
            <Reason />
          </Entry>
        </details>
      )}
      {owner && (
        <details>
          <summary>Adjust invoice</summary>
          <p>
            Use a negative amount to reduce dues or a positive amount to
            increase them.
          </p>
          <Entry
            title="Post adjustment"
            submit={(f) =>
              post({
                op: "adjust",
                ...target,
                amount: paise(f.amount!),
                reason: f.reason!,
              })
            }
          >
            <Amount signed />
            <Reason />
          </Entry>
        </details>
      )}
    </article>
  );
}

function Reconciliation({
  branch,
  ledger,
  post,
}: {
  branch: string;
  ledger: Ledger;
  post: Post;
}) {
  const current = ledger.today.slice(0, 7);
  const [month, setMonth] = useState(current);
  const [invoice, setInvoice] = useState("");
  const [result, setResult] = useState<PeriodTotals>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  function reset() {
    setResult(undefined);
    setError("");
  }
  async function review() {
    reset();
    setLoading(true);
    try {
      setResult(
        await request(branch, {
          op: "period",
          month: month + "-01",
          invoice: invoice || undefined,
        }),
      );
    } catch (e) {
      setError(
        e instanceof Rejected
          ? e.message
          : "Unable to load this month. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="panel gc-period">
      <h2>Monthly reconciliation</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void review();
        }}
      >
        <label>
          Ledger month
          <input
            type="month"
            required
            max={current}
            value={month}
            disabled={loading}
            onChange={(e) => {
              reset();
              setMonth(e.target.value);
            }}
          />
        </label>
        <label>
          Review scope
          <select
            disabled={loading}
            value={invoice}
            onChange={(e) => {
              reset();
              setInvoice(e.target.value);
            }}
          >
            <option value="">Entire branch</option>
            {ledger.invoices?.map((i) => (
              <option key={i.id} value={i.id}>
                Invoice #{i.number}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={loading}>
          {loading ? "Checking…" : "Review month"}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div>
          <div className="row flex-wrap">
            <h3>
              {month} · {invoice ? "Invoice" : "Branch"}
            </h3>
            <strong role="status">
              {result.closed ? "Closed" : "Open"} · {result.discrepancies}{" "}
              discrepancies
            </strong>
          </div>
          <dl>
            {(
              [
                ["Opening dues", result.opening],
                ["Invoices issued", result.issued],
                ["Adjustments", result.adjusted],
                ["Received", result.received],
                ["Refunded", result.refunded],
                ["Closing dues", result.closing],
                ["Expenses incurred", result.incurred],
                ["Expenses paid", result.paid],
                ["Net cash", result.netCash],
              ] as const
            ).map(([label, n]) =>
              n === undefined ? null : (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{money(n)}</dd>
                </div>
              ),
            )}
          </dl>
          {!invoice && (
            <p>
              Net cash equals receipts less refunds and expenses paid. Unpaid
              costs count only when paid.
            </p>
          )}
          {!invoice &&
            ledger.owner &&
            !result.closed &&
            month < current &&
            result.discrepancies === 0 && (
              <details>
                <summary>Close accounting period</summary>
                <p>
                  Closing locks this month and all earlier months for this
                  branch. After the first close, close months in order. This
                  cannot be undone.
                </p>
                <Entry
                  title="Confirm closure"
                  submit={() => post({ op: "close", month: result.month })}
                >
                  <label className="confirmation">
                    <input required type="checkbox" />I reviewed the branch
                    totals through {month}
                  </label>
                </Entry>
              </details>
            )}
        </div>
      )}
    </section>
  );
}

function SplitPayment({ ledger, post }: { ledger: Ledger; post: Post }) {
  const due = ledger.invoices?.filter((i) => i.due > 0) ?? [];
  if (ledger.archived || due.length < 2) return null;
  return (
    <details>
      <summary>Split one receipt across invoices</summary>
      <p>Enter shares for 2–10 invoices on this page. Leave the rest blank.</p>
      <Entry
        title="Post split receipt"
        submit={(f) =>
          post({
            op: "receive",
            member: ledger.member!,
            method: f.method as "cash" | "bank" | "upi",
            reference: f.reference!,
            confirmed: true,
            ...splitReceipt(due, f),
          })
        }
      >
        {due.map((i) => (
          <label key={i.id}>
            Invoice #{i.number} · due {money(i.due)}
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={i.due / 100}
              name={i.id}
            />
          </label>
        ))}
        <label>
          Method
          <select name="method">
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank">Bank transfer</option>
          </select>
        </label>
        <Amount />
        <Reference label="Unique payment reference" />
        <label className="confirmation">
          <input type="checkbox" required />I verified receipt of the full
          amount
        </label>
      </Entry>
    </details>
  );
}
