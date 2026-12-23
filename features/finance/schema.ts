import { z } from "zod";
const amount = z.int().positive().max(1000000000);
const revision = z.int().positive();
const member = z.uuid();
const reference = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}]+$/u);
const reason = z.string().trim().min(1).max(200);
const month = z.iso.date().refine((date) => date.endsWith("-01"));
const target = { invoice: z.uuid(), revision };
const allocation = z.strictObject({ ...target, amount });
export const financeAction = z.strictObject({
  action: z.literal("finance"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({
      op: z.literal("list"),
      number: z
        .string()
        .regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/)
        .optional(),
      before: z.int().positive().optional(),
    }),
    z.strictObject({
      op: z.literal("issue"),
      member,
      contract: z.uuid(),
      revision,
    }),
    z
      .strictObject({
        op: z.literal("receive"),
        member,
        method: z.enum(["cash", "upi", "bank"]),
        amount,
        reference,
        confirmed: z.literal(true),
        allocations: z.array(allocation).min(1).max(10),
      })
      .refine(
        (c) =>
          c.allocations.reduce((n, a) => n + a.amount, 0) === c.amount &&
          new Set(c.allocations.map((a) => a.invoice)).size ===
            c.allocations.length,
      ),
    z.strictObject({
      op: z.literal("credit"),
      member,
      ...target,
      reason,
      due: z.iso.date(),
    }),
    z.strictObject({
      op: z.literal("adjust"),
      member,
      ...target,
      amount: z
        .int()
        .min(-1000000000)
        .max(1000000000)
        .refine((n) => n !== 0),
      reason,
    }),
    z.strictObject({
      op: z.literal("refund"),
      member,
      ...target,
      allocation: z.uuid(),
      amount,
      reason,
      reference,
    }),
    z.strictObject({
      op: z.literal("period"),
      month,
      invoice: z.uuid().optional(),
    }),
    z.strictObject({ op: z.literal("close"), month }),
    z.strictObject({
      op: z.literal("payExpense"),
      expense: z.uuid(),
      paidOn: z.iso.date(),
    }),
    z.strictObject({
      op: z.literal("expense"),
      paidOn: z.iso.date().optional(),
      category: z.string().trim().min(1).max(50),
      date: z.iso.date(),
      amount,
      reference,
      reason,
    }),
  ]),
});
export type Command = z.infer<typeof financeAction>["command"];
export function paise(value: string) {
  const match = /^(-?)(\d{1,8})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw Error("Enter rupees with at most two decimal places.");
  return (
    (match[1] ? -1 : 1) *
    (Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0")))
  );
}
export type Invoice = {
  tax: number;
  id: string;
  number: number;
  total: number;
  description: string;
  created_at: string;
  due_date: string;
  overdue_days: number;
  due: number;
  net: number;
  revision: number;
  status: string;
  credited: boolean;
  member_snapshot: { name: string; number: string };
  payments: {
    id: string;
    receipt: number;
    reference: string;
    method: string;
    at: string;
    total: number;
    amount: number;
    refundable: number;
  }[];
  refunds: {
    amount: number;
    reason: string;
    reference: string;
    at: string;
    allocation: string;
  }[];
  adjustments: { amount: number; reason: string; at: string }[];
};
export type Ledger = {
  today: string;
  owner: boolean;
  member: string | null;
  name: string | null;
  archived: boolean;
  outstanding: number | null;
  pending: {
    id: string;
    revision: number;
    terms: { code: string; price: number; inclusiveTax?: { bps: number; paise: number } };
    start: string;
  } | null;
  invoices: Invoice[] | null;
  summary: { collected: number; refunded: number; spent: number } | null;
  expenses:
    | {
        id: string;
        paid_on: string | null;
        incurred_on: string;
        amount: number;
        name: string;
        reason: string;
        evidence: string;
      }[]
    | null;
};
