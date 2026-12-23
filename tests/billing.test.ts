import { createHmac } from "node:crypto";
import { expect, it } from "vitest";
import { verifyEvent } from "../server/razorpay";
import { billingDatabaseAllowed, charge, reconcile, reverse } from "../jobs/billing";
import { subscriptionAction } from "../features/subscriptions/schema";
const raw = Buffer.from(
  JSON.stringify({
    account_id: "merchant",
    event: "subscription.charged",
    payload: {
      subscription: { entity: { id: "sub_1" } },
      payment: { entity: { id: "pay_1" } },
    },
  }),
);
const signature = createHmac("sha256", "old").update(raw).digest("hex");
it("validates the raw envelope before parsing and supports secret rotation", () => {
  expect(verifyEvent(raw, signature, "merchant", "new", "old")).toMatchObject({ ref: "sub_1" });
  expect(() =>
    verifyEvent(
      Buffer.concat([raw, Buffer.from(" ")]),
      signature,
      "merchant",
      "old",
    ),
  ).toThrow();
  expect(() => verifyEvent(raw, signature, "other", "old")).toThrow();
  expect(() => verifyEvent(raw, signature, "merchant", "new")).toThrow();
});
it("binds signed subscription events to the same bare merchant ID", () => {
  const merchant = "AB123456789012";
  const verify = (id: string, key = "test") => {
    const body = Buffer.from(raw.toString().replace("merchant", id));
    const proof = createHmac("sha256", key).update(body).digest("hex");
    return verifyEvent(body, proof, merchant, "test");
  };
  expect(verify("acc_" + merchant)).toEqual(verify(merchant));
  expect(() => verify("acc_" + merchant, "wrong")).toThrow("Invalid proof");
  for (const id of ["acc_AB123456789013", "acc_acc_" + merchant, "x_" + merchant])
    expect(() => verify(id)).toThrow("Account mismatch");
});
const i = {
  id: "18d445b3-d530-4217-af67-423b9bc82908",
  plan: "plan_a",
  cycle: "monthly" as const,
  amount: 49900,
  state: "running",
  cancel: false,
  ref: "sub_1",
};
const f = {
  id: "inv_1",
  payment_id: "pay_1",
  subscription_id: i.ref,
  billing_start: 100,
  billing_end: 100 + 30 * 86400,
  status: "paid",
  currency: "INR",
  amount: i.amount,
  amount_paid: i.amount,
};
const p = {
  id: "pay_1",
  invoice_id: f.id,
  amount: i.amount,
  status: "captured",
  captured: true,
  currency: "INR",
};
const s = {
  id: i.ref,
  plan_id: i.plan,
  notes: { intent: i.id },
  short_url: "https://rzp.io/i/test",
  status: "active",
};
it.each([
  { amount: 1 },
  { invoice_id: "inv_other" },
  { currency: "USD" },
  { captured: false },
  { id: "pay_wrong" },
])("rejects mismatched payment %j", async (patch) => {
  await expect(
    charge(i, f, async () => ({ ...p, ...patch })),
  ).rejects.toThrow();
});
it("validates two paid periods independently even when newest arrives first", async () => {
  const renewal = {
    ...f, id: "inv_2", payment_id: "pay_2", billing_start: f.billing_end,
    billing_end: f.billing_end + 31 * 86400,
  };
  const paid: unknown[] = [];
  await reconcile(i, [], async (path) => {
    if (path.startsWith("invoices?")) {
      return { items: path.endsWith("skip=0")
        ? [renewal, ...Array(99).fill({ status: "issued" })] : [f] };
    }
    if (path === "payments/pay_2") return { ...p, id: "pay_2", invoice_id: "inv_2" };
    if (path === "payments/pay_1") return p;
    return s;
  }, async (record) => {
    if (record.op === "paid") paid.push(record.payment);
    return true;
  });
  expect(paid).toEqual(["pay_1", "pay_2"]);
});

it("fails the run if the database refuses the final subscription update", async () => {
  await expect(reconcile(i, [], async (path) =>
    path.startsWith("invoices?") ? { items: [] } : s,
    async () => false,
  )).rejects.toThrow("Subscription update rejected");
});

it("rejects browser-selected amount and provider facts", () => {
  const command = { op: "checkout", plan: "growth", cycle: "annual" };
  const action = { action: "subscription", branch: i.id, command };
  expect(subscriptionAction.safeParse(action).success).toBe(true);
  expect(
    subscriptionAction.safeParse({
      ...action,
      command: { ...command, amount: 1 },
    }).success,
  ).toBe(false);
});
it("resolves ambiguous creates through read-only lookup without resubmitting", async () => {
  const ops: string[] = [];
  const post = async (c: Record<string, unknown>) => {
    ops.push(String(c.op));
    return true;
  };
  await expect(
    reconcile(
      { ...i, state: "queued", ref: null },
      [],
      async (path) => {
        if (path === "plans/plan_a")
          return {
            id: i.plan,
            period: "monthly",
            interval: 1,
            item: { amount: i.amount, currency: "INR" },
          };
        throw Error("timeout");
      },
      post,
    ),
  ).rejects.toThrow("timeout");
  await reconcile(
    { ...i, state: "creating", ref: null },
    [],
    async (path, body) => {
      expect(body).toBeUndefined();
      expect(path).toMatch(/^subscriptions\?/);
      return { items: [s] };
    },
    post,
  );
  expect(ops).toEqual(["claim", "attach"]);
});
it("recovers a missed payment and requests cancellation at period end", async () => {
  const ops: string[] = [];
  await reconcile(
    { ...i, cancel: true },
    [],
    async (path, body) => {
      if (path.startsWith("invoices?")) return { items: [f] };
      if (path.startsWith("payments/")) return p;
      if (body) expect(body).toEqual({ cancel_at_cycle_end: 1 });
      return s;
    },
    async (c) => {
      ops.push(String(c.op));
      return true;
    },
  );
  expect(ops).toEqual(["paid", "cancelled", "sync"]);
});
it("requires matching processed refund evidence", async () => {
  const e = {
    event: "evt",
    kind: "refund",
    payment: p.id,
    reversal: "rfnd_test",
  };
  const refund = {
    id: e.reversal,
    payment_id: p.id,
    amount: p.amount,
    currency: "INR",
    status: "processed",
  };
  await reverse(
    e,
    async () => refund,
    async (c) => c.payment === p.id,
  );
  await expect(
    reverse(
      e,
      async () => ({ ...refund, status: "pending" }),
      async () => true,
    ),
  ).rejects.toThrow();
});
it("flags refunds discovered during reconciliation before access can be granted", async () => {
  const fact = await charge(i, f, async () => ({ ...p, amount_refunded: 1 }));
  expect(fact.reversed).toBe("yes");
});
it("submits cycle-end cancellation while a renewal is pending", async () => {
  const ops: string[] = [];
  await reconcile(
    { ...i, cancel: true },
    [],
    async (path, body) => {
      if (path.startsWith("invoices?")) return { items: [] };
      if (body) expect(body).toEqual({ cancel_at_cycle_end: 1 });
      return { ...s, status: "pending" };
    },
    async (c) => {
      ops.push(String(c.op));
      return true;
    },
  );
  expect(ops).toEqual(["cancelled", "sync"]);
});
it("independently verifies a missed refund and does not invent a webhook", async () => {
  const refund = {
    id: "rfnd_test",
    payment_id: p.id,
    amount: p.amount,
    currency: "INR",
    status: "processed",
  };
  const ops: Record<string, string | number>[] = [];
  await reconcile(
    i,
    [],
    async (path) => {
      if (path.startsWith("invoices?")) return { items: [f] };
      if (path.startsWith("payments/pay_1/refunds?"))
        return { items: [refund] };
      if (path === "refunds/rfnd_test") return refund;
      if (path === "payments/pay_1")
        return { ...p, status: "refunded", amount_refunded: p.amount };
      return s;
    },
    async (c) => {
      ops.push(c);
      return true;
    },
  );
  expect(ops[0]?.reversed).toBe("yes");
  expect(ops[1]).toEqual({
    op: "refund",
    payment: p.id,
    reversal: refund.id,
    amount: p.amount,
  });
});

it("isolates the staging billing pooler from other projects and roles", () => {
  const ref = "a".repeat(20);
  const db = new URL("postgres://gymos_billing." + ref +
    ":dummy@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres");
  expect(billingDatabaseAllowed(db, false, ref)).toBe(true);
  expect(billingDatabaseAllowed(db, true)).toBe(false);
  expect(billingDatabaseAllowed(db, false, "b".repeat(20))).toBe(false);
  expect(billingDatabaseAllowed(db, false)).toBe(false);
  db.username = "gymos_runtime." + ref;
  expect(billingDatabaseAllowed(db, false, ref)).toBe(false);
  db.username = "gymos_billing";
  db.hostname = "db." + ref + ".supabase.co";
  db.port = "5432";
  expect(billingDatabaseAllowed(db, false, ref)).toBe(true);
  db.search = "?sslmode=disable";
  expect(billingDatabaseAllowed(db, false, ref)).toBe(false);
});
