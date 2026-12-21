import { describe, expect, it } from "vitest";
import { deploymentMode, validateEnvironment } from "../lib/env";
import { cn } from "../lib/utils";

describe("environment boundaries", () => {
  it("allows credential-free local builds", () => {
    expect(validateEnvironment({}).NEXT_PUBLIC_SUPABASE_URL)
      .toBe("http://127.0.0.1:55321");
  });

  it.each([
    { APP_ENV: "unknown" },
    { APP_ORIGIN: "invalid" },
    { APP_ENV: "production" },
    { VERCEL_ENV: "production" },
    { VERCEL_ENV: "preview" },
    { APP_ENV: "staging" },
    { NEXT_PUBLIC_SUPABASE_URL: "https://example.com" },
    { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "private" },
    { APP_ORIGIN: "http://localhost@remote.example" },
  ])("rejects unsafe or incomplete configuration %#", (input) => {
    expect(() => validateEnvironment(input)).toThrow();
  });

  it("matches staging to the configured project", () => {
    const ref = "a".repeat(20);
    const env = {
      APP_ENV: "staging",
      APP_ORIGIN: "https://staging.example.org",
      NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
      STAGING_SUPABASE_REF: ref,
    };
    expect(validateEnvironment(env).APP_ORIGIN).toBe(env.APP_ORIGIN);
    expect(() => validateEnvironment({ ...env, STAGING_SUPABASE_REF: "b".repeat(20) })).toThrow();
  });
});

it("merges conflicting Tailwind utilities", () => {
  expect(cn("p-2", false, "p-4")).toBe("p-4");
});

describe("deployment route selection", () => {
  it("selects the isolated demo on the default Vercel production target", () => {
    expect(deploymentMode({ VERCEL_ENV: "production" })).toBe("demo");
    expect(deploymentMode({ VERCEL_ENV: "production", APP_ENV: "demo" })).toBe("demo");
    expect(deploymentMode({})).toBe("app");
  });

  it("never silently converts an explicitly configured app into a demo", () => {
    for (const APP_ENV of ["development", "staging", "production", "unknown"]) {
      expect(() => deploymentMode({ VERCEL_ENV: "production", APP_ENV })).toThrow();
    }
    expect(() => deploymentMode({ VERCEL_ENV: "preview" })).toThrow();
  });
});
