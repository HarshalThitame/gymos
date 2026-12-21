import { it, expect } from "vitest";
import { callback, estimate, plans } from "../features/marketing/model";
it("calculates monthly time and renewal value in paise including a loss", () => {
  expect(estimate(5, 200, 1, 1200, 79900)).toEqual({
    value: 220000,
    net: 140100,
    roi: 175,
  });
  expect(estimate(0, 0, 0, 0, 49900)).toEqual({
    value: 0,
    net: -49900,
    roi: -100,
  });
  for (const n of [-1, 745, 1.5, Infinity, NaN])
    expect(estimate(n, 200, 1, 1000, 49900)).toBeNull();
});
it("shows exact yearly savings", () => {
  expect(plans.map((p) => p.monthly * 12 - p.annual)).toEqual([
    98900, 158900, 298900,
  ]);
});
it("requires consent, normalizes mobile numbers and rejects bot and privileged fields", () => {
  const input = {
    channel: "demo",
    gym: "Example",
    city: "Pune",
    phone: "9876543210",
    needs: "Fee reminders",
    companyUrl: "",
    consent: true,
  };
  expect(callback.parse(input).phone).toBe("+919876543210");
  for (const extra of [
    { consent: false },
    { companyUrl: "spam" },
    { stage: "paid" },
    { phone: "1234567890" },
    { needs: "    " },
    { channel: "sales" },
  ])
    expect(callback.safeParse({ ...input, ...extra }).success).toBe(false);
});
