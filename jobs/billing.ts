// Run as a single scheduled process with the isolated billing login.
import postgres from "postgres";
import { z } from "zod";
const id = (prefix: string) =>
  z.string().regex(new RegExp("^" + prefix + "_[A-Za-z0-9]+$"));
const money = z.int().positive();
const subscription = z.object({
  id: id("sub"),
  plan_id: id("plan"),
  status: z.enum([
    "created",
    "authenticated",
    "active",
    "pending",
    "halted",
    "cancelled",
    "completed",
    "expired",
    "paused",
  ]),
  notes: z.object({ intent: z.uuid() }),
  short_url: z.string().optional(),
});
const invoice = z.object({
  id: id("inv"),
  payment_id: id("pay"),
  subscription_id: id("sub"),
  billing_start: money,
  billing_end: money,
  amount: money,
  amount_paid: money,
  currency: z.literal("INR"),
  status: z.literal("paid"),
});
const payment = z.object({
  id: id("pay"),
  invoice_id: id("inv"),
  amount: money,
  currency: z.literal("INR"),
  captured: z.literal(true),
  amount_refunded: z.int().nonnegative().default(0),
  status: z.enum(["captured", "refunded"]),
});
type Intent = {
  id: string;
  plan: string;
  amount: number;
  cycle: "monthly" | "annual";
  ref: string | null;
  state: string;
  cancel: boolean;
};
type Event = {
  event: string;
  kind: string;
  ref?: string;
  payment?: string;
  reversal?: string;
};
type Api = (path: string, body?: object) => Promise<unknown>;
type Post = (data: Record<string, string | number>) => Promise<boolean>;
export async function charge(i: Intent, raw: unknown, api: Api) {
  const f = invoice.parse(raw);
  const p = payment.parse(await api("payments/" + f.payment_id));
  const days = (f.billing_end - f.billing_start) / 86400;
  if (
    p.id !== f.payment_id ||
    p.invoice_id !== f.id ||
    f.subscription_id !== i.ref ||
    f.amount !== i.amount ||
    f.amount_paid !== i.amount ||
    p.amount !== i.amount ||
    (i.cycle === "annual" ? days < 364 || days > 367 : days < 27 || days > 32)
  )
    throw Error("Charge mismatch");
  return {
    op: "paid",
    id: i.id,
    ref: f.subscription_id,
    invoice: f.id,
    payment: p.id,
    amount: p.amount,
    reversed: p.status === "refunded" || p.amount_refunded > 0 ? "yes" : "no",
    start: f.billing_start,
    end: f.billing_end,
  };
}
function match(i: Intent, raw: unknown) {
  const s = subscription.parse(raw);
  if (
    s.notes.intent !== i.id ||
    s.plan_id !== i.plan ||
    (i.ref && s.id !== i.ref)
  )
    throw Error("Mapping mismatch");
  return s;
}
async function pages(
  api: Api,
  path: string,
  visit: (raw: unknown) => Promise<void>,
) {
  for (let skip = 0; skip < 10000; skip += 100) {
    const list = z
      .object({ items: z.array(z.unknown()).max(100) })
      .parse(
        await api(
          path + (path.includes("?") ? "&" : "?") + "count=100&skip=" + skip,
        ),
      );
    for (const item of list.items) await visit(item);
    if (list.items.length < 100) return;
  }
  throw Error("Review pagination");
}
export async function reconcile(
  i: Intent,
  events: Event[],
  api: Api,
  post: Post,
) {
  if (!i.ref) {
    let raw: unknown;
    if (i.state === "queued") {
      const plan = z
        .object({
          id: id("plan"),
          period: z.string(),
          interval: z.literal(1),
          item: z.object({ amount: money, currency: z.literal("INR") }),
        })
        .parse(await api("plans/" + i.plan));
      if (
        plan.id !== i.plan ||
        plan.period !== (i.cycle === "annual" ? "yearly" : "monthly") ||
        plan.item.amount !== i.amount
      )
        throw Error("Plan mismatch");
      if (!(await post({ op: "claim", id: i.id }))) return;
      raw = await api("subscriptions", {
        plan_id: i.plan,
        total_count: i.cycle === "annual" ? 5 : 60,
        quantity: 1,
        expire_by: Math.floor(Date.now() / 1000) + 86400,
        customer_notify: 0,
        notes: { intent: i.id },
      });
    } else {
      await pages(api, "subscriptions", async (item) => {
        if (subscription.safeParse(item).data?.notes.intent === i.id) {
          if (raw) throw Error("Ambiguous mandate");
          raw = item;
        }
      });
    }
    const s = match(i, raw);
    if (
      !s.short_url ||
      !/^https:\/\/rzp\.io\/[a-zA-Z0-9/_-]+$/.test(s.short_url)
    )
      throw Error("Checkout unavailable");
    if (!(await post({ op: "attach", id: i.id, ref: s.id, url: s.short_url })))
      throw Error();
    return;
  }
  const ref = id("sub").parse(i.ref);
  const s = match(i, await api("subscriptions/" + ref));
  const settled = new Set<string>();
  // A future renewal must follow its verified predecessor, even across pages.
  const paid: z.infer<typeof invoice>[] = [];
  await pages(api, "invoices?subscription_id=" + ref, async (item) => {
    if (z.object({ status: z.string() }).parse(item).status !== "paid") return;
    paid.push(invoice.parse(item));
  });
  paid.sort((a, b) => a.billing_start - b.billing_start);
  for (const item of paid) {
    const fact = await charge(i, item, api);
    const event = events.find(
      (e) => e.payment === fact.payment && e.kind === "subscription.charged",
    );
    if (!(await post(event ? { ...fact, event: event.event } : fact)))
      throw Error("Conflict");
    settled.add(fact.payment);
    // A missed refund webhook must not leave the reversal ledger incomplete.
    if (fact.reversed === "yes") {
      let processed = 0;
      await pages(api, "payments/" + fact.payment + "/refunds", async (raw) => {
        const refund = z
          .object({
            id: id("rfnd"),
            payment_id: id("pay"),
            status: z.string(),
          })
          .parse(raw);
        if (refund.payment_id !== fact.payment) throw Error("Refund mismatch");
        if (refund.status !== "processed") return;
        await reverse(
          {
            kind: "refund",
            payment: fact.payment,
            reversal: refund.id,
          },
          api,
          post,
        );
        processed++;
      });
      if (!processed) throw Error("Awaiting refund evidence");
    }
  }
  if (i.cancel && (s.status === "active" || s.status === "pending")) {
    const result = match(
      i,
      await api("subscriptions/" + ref + "/cancel", { cancel_at_cycle_end: 1 }),
    );
    if (!["active", "pending", "cancelled"].includes(result.status))
      throw Error();
    if (!(await post({ op: "cancelled", id: i.id, ref })))
      throw Error("Cancellation receipt missing");
  }
  const sync = { op: "sync", id: i.id, ref, status: s.status };
  for (const e of events) {
    if (
      e.kind === "subscription.charged" &&
      (!e.payment || !settled.has(e.payment))
    )
      throw Error("Awaiting invoice");
    if (!(await post({ ...sync, event: e.event })))
      throw Error("Event update rejected");
  }
  if (!(await post(sync))) throw Error("Subscription update rejected");
}
export async function reverse(
  e: Omit<Event, "event"> & { event?: string },
  api: Api,
  post: Post,
) {
  const refund = e.kind === "refund";
  const key = id(refund ? "rfnd" : "disp").parse(e.reversal);
  const r = z
    .object({
      id: z.string(),
      payment_id: id("pay"),
      amount: money,
      currency: z.literal("INR"),
      status: z.string(),
    })
    .parse(await api((refund ? "refunds/" : "disputes/") + key));
  if (
    r.id !== key ||
    r.payment_id !== e.payment ||
    (refund ? r.status !== "processed" : r.status !== "lost")
  )
    throw Error("Review reversal");
  if (
    !(await post({
      op: e.kind,
      ...(e.event ? { event: e.event } : {}),
      payment: r.payment_id,
      reversal: key,
      amount: r.amount,
    }))
  )
    throw Error("Missing charge");
}
export function billingDatabaseAllowed(db: URL, local: boolean, ref?: string) {
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    db.search || db.hash || !db.password || db.pathname !== "/postgres"
  ) return false;
  if (local)
    return db.username === "gymos_billing" &&
      ["localhost", "127.0.0.1"].includes(db.hostname);
  if (!ref || !/^[a-z0-9]{20}$/.test(ref)) return false;
  if (db.hostname === "db." + ref + ".supabase.co")
    return db.username === "gymos_billing" && ["", "5432"].includes(db.port);
  return /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(db.hostname) &&
    ["5432", "6543"].includes(db.port) &&
    db.username === "gymos_billing." + ref;
}

async function run() {
  const env = z
    .object({
      APP_ENV: z.enum(["development", "staging"]),
      GYMOS_BILLING_URL: z.url(),
      RAZORPAY_TEST_ACCOUNT: z.string().min(4),
      RAZORPAY_KEY_ID: z.string().regex(/^rzp_test_[A-Za-z0-9]+$/),
      RAZORPAY_KEY_SECRET: z.string().min(8),
    })
    .parse(process.env);
  const db = new URL(env.GYMOS_BILLING_URL),
    local = env.APP_ENV === "development";
  if (!billingDatabaseAllowed(db, local, process.env.STAGING_SUPABASE_REF))
    throw Error();
  const sql = postgres(db.href, {
    max: 1,
    prepare: false,
    ssl: local ? false : "verify-full",
    connect_timeout: 5,
  });
  const account = env.RAZORPAY_TEST_ACCOUNT;
  const api: Api = async (path, body) => {
    const response = await fetch("https://api.razorpay.com/v1/" + path, {
      method: body ? "POST" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        Authorization:
          "Basic " +
          Buffer.from(
            env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET,
          ).toString("base64"),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw Error();
    return response.json();
  };
  const post: Post = async (data) =>
    (
      await sql`select gymos.billing_post(${account},${sql.json(data)}) as ok`
    )[0]?.ok === true;
  try {
    const [row] = await sql`select gymos.billing_work(${account}) as work`;
    const { intents, events }: { intents: Intent[]; events: Event[] } =
      row!.work;
    let failures = 0;
    for (const i of intents) {
      const batch = events.filter(
        (e) => e.ref === i.ref && e.kind.startsWith("subscription."),
      );
      try {
        await reconcile(i, batch, api, post);
      } catch {
        for (const e of batch) await post({ op: "retry", event: e.event });
        failures++;
      }
    }
    for (const e of events) {
      if (
        e.ref &&
        e.kind.startsWith("subscription.") &&
        intents.some((i) => i.ref === e.ref)
      )
        continue;
      try {
        if (["refund", "dispute"].includes(e.kind)) await reverse(e, api, post);
        else {
          await post({ op: "review", event: e.event });
          failures++;
        }
      } catch {
        await post({ op: "retry", event: e.event });
        failures++;
      }
    }
    if (failures) throw Error();
    await sql`select gymos.billing_completed(${account})`;
  } finally {
    await sql.end();
  }
}
if (import.meta.main)
  run().catch(() => {
    console.error(
      "Billing reconciliation incomplete. Review pending events and intents.",
    );
    process.exitCode = 1;
  });
