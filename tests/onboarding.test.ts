import { expect, it } from "vitest";
import { z } from "zod";
import { slugSchema, setupActions } from "../lib/onboarding";
const schema = z.discriminatedUnion("action", setupActions);
it.each([
  "accounts",
  "admin",
  "demo",
  "gym.localhost",
  "-gym",
  "gym-",
  "a",
  "a".repeat(41),
])("rejects invalid gym address %s", (slug) => {
  expect(slugSchema.safeParse(slug).success).toBe(false);
});
it("normalizes subdomains and accepts Indian gym names", () => {
  const result = schema.parse({
    action: "details",
    name: "पुणे फिटनेस",
    address: "Kothrud, Pune 411038",
    branch: "मुख्य",
    slug: "PUNE-Gym",
    revision: 0,
  });
  expect(result).toMatchObject({ slug: "pune-gym" });
});
it("does not accept client-selected tenant, quota or prices", () => {
  const data = {
    action: "activate",
    revision: 1,
    plan: "12345678-1234-4123-8123-123456789abc",
  };
  expect(schema.safeParse(data).success).toBe(true);
  for (const key of ["quota", "tenant_id", "price", "trial_end", "status"])
    expect(schema.safeParse({ ...data, [key]: 1 }).success).toBe(false);
});
it("rejects injected brand CSS", () => {
  expect(
    schema.safeParse({
      action: "brand",
      accent: "url(https://example.org)",
      revision: 2,
    }).success,
  ).toBe(false);
});
