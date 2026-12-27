import { it, expect } from "vitest";
import { paise, financeAction, splitReceipt } from "../features/finance/schema";
const id = "9cedcddb-4ef9-4f47-89b3-05444f51ebf9";
const valid = (command: object) =>
  financeAction.safeParse({ action: "finance", branch: id, command }).success;
const allocation = { invoice: id, revision: 1, amount: 10000 };
const payment = {
  op: "receive",
  member: id,
  method: "upi",
  reference: "TX001",
  amount: 10000,
  confirmed: true,
  allocations: [allocation],
};
it("converts rupees without floating point rounding", () => {
  expect(paise("1.15")).toBe(115);
  expect(paise("0.01")).toBe(1);
  expect(paise("-9.9")).toBe(-990);
  expect(paise("10000000")).toBe(1000000000);
});
it.each(["1.001", "1e3", "", "-", "Infinity", "1,000"])(
  "rejects malformed currency %s",
  (value) => expect(() => paise(value)).toThrow(),
);
it("requires an exact confirmed allocation", () =>
  expect(valid(payment)).toBe(true));
it.each([
  { tenant: id },
  { amount: 9999 },
  { confirmed: false },
  { method: "card" },
  { reference: " " },
  { paid: true },
  { allocations: [] },
  { amount: 20000, allocations: [allocation, allocation] },
  { amount: 10.5 },
])("rejects payment %o", (data) =>
  expect(valid({ ...payment, ...data })).toBe(false),
);
it("accepts a reasoned credit with a real calendar date", () => {
  const credit = {
    op: "credit",
    member: id,
    invoice: id,
    revision: 1,
    reason: "Owner confirmed",
    due: "2028-02-29",
  };
  expect(valid(credit)).toBe(true);
  expect(valid({ ...credit, due: "2027-02-29" })).toBe(false);
  expect(valid({ ...credit, reason: " " })).toBe(false);
});
it("requires allocation and evidence for positive refunds", () => {
  const refund = {
    op: "refund",
    member: id,
    ...allocation,
    allocation: id,
    reference: "R-1",
    reason: "Returned",
  };
  expect(valid(refund)).toBe(true);
  expect(valid({ ...refund, amount: -1 })).toBe(false);
  expect(valid({ ...refund, allocation: undefined })).toBe(false);
  expect(valid({ ...refund, reference: "" })).toBe(false);
});

it("separates period reads from branch-wide close and payment dates", () => {
  const month = "2026-02-01";
  expect(valid({ op: "period", month, invoice: id })).toBe(true);
  expect(valid({ op: "close", month })).toBe(true);
  expect(valid({ op: "close", month, invoice: id })).toBe(false);
  expect(valid({ op: "close", month: "2026-02-02" })).toBe(false);
  expect(valid({ op: "payExpense", expense: id, paidOn: "2026-02-29" })).toBe(
    false,
  );
});

it.each(["advance", "discount", "reverse", "taxPolicy"])(
  "rejects unsupported %s postings",
  (op) => {
    expect(valid({ op, amount: 100 })).toBe(false);
  },
);

it("balances split receipts by invoice revision in integer paise", () => {
  const invoices = [
    { id: "a", revision: 2, due: 100 },
    { id: "b", revision: 7, due: 250 },
  ];
  expect(splitReceipt(invoices, { amount: "3.01", a: "1", b: "2.01" })).toEqual(
    {
      amount: 301,
      allocations: [
        { invoice: "a", revision: 2, amount: 100 },
        { invoice: "b", revision: 7, amount: 201 },
      ],
    },
  );
  expect(() =>
    splitReceipt(invoices, { amount: "3", a: "1", b: "2.01" }),
  ).toThrow();
  expect(() =>
    splitReceipt(invoices, { amount: "3", a: "1.01", b: "1.99" }),
  ).toThrow();
  expect(() => splitReceipt(invoices, { amount: "1", a: "1" })).toThrow();
});
