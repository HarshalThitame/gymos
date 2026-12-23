import { createHmac } from "node:crypto";
import { expect, it } from "vitest";
import { dashboardAction, dashboardResponse } from "../features/dashboard/schema";
import { verifyEvent } from "../server/razorpay";

const branch = "5d442340-20b1-42ff-9ccd-dfb110ec39cb";
const request = { action: "dashboard", view: "owner", branch };
const cursor = { at: "2028-01-01T00:00:00.123456+00:00", id: branch };
it("accepts an inclusive leap year and retains timestamp precision", () => {
  const range = { from: "2028-01-01", to: "2028-12-31" };
  expect(dashboardAction.parse({ ...request, range, cursor }).cursor).toEqual(cursor);
  expect(dashboardAction.parse({ action: "dashboard", view: "platform" }).view).toBe("platform");
});
it.each([{ tenant: branch }, { branch: undefined }, { view: "platform" }, { view: "admin" },
  { cursor: { id: branch } }, { range: { from: "2028-01-01", to: "2029-01-01" } },
  { range: { from: "2028-02-30", to: "2028-03-01" } }])("rejects invalid scope or range %j", delta => {
  expect(dashboardAction.safeParse({ ...request, ...delta }).success).toBe(false);
});
const empty = { branch, asOf: cursor.at, zone: "Asia/Kolkata", unit: "INR-paise",
  today: "2028-01-01", from: "2028-01-01", to: "2028-01-01", source: "database",
  rows: [], days: [], next: null };
it("distinguishes unavailable, zero and empty and rejects leaked fields", () => {
  for (const followupsDue of [null, 0]) {
    const dto = { ...empty, view: "reception", metrics: { followupsDue } };
    expect(dashboardResponse.parse(dto)).toEqual(dto);
    expect(dashboardResponse.safeParse({ ...dto, metrics: { followupsDue, gross: 20 } }).success).toBe(false);
  }
  const member = { ...empty, view: "member", metrics: { pass: null, scan: false, dues: 0, remainingDates: 0 } };
  expect(dashboardResponse.parse(member)).toEqual(member);
  expect(dashboardResponse.safeParse({ ...member, notes: [] }).success).toBe(false);
});
it("keeps only signed failed invoice identifiers and drops raw payment fields", () => {
  const raw = Buffer.from(JSON.stringify({ account_id: "fixture", event: "payment.failed", payload: {
    payment: { entity: { id: "pay_123", invoice_id: "inv_123", email: "private" } },
    subscription: { entity: { id: "sub_123" } },
  } }));
  const signature = createHmac("sha256", "secret").update(raw).digest("hex");
  expect(verifyEvent(raw, signature, "fixture", "secret")).toEqual({
    kind: "payment.failed", ref: "sub_123", payment: "pay_123", invoice: "inv_123",
  });
});
