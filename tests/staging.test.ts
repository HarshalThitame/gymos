import { expect, it } from "vitest";
import { runtimeDatabaseAllowed } from "../lib/runtime-db";
import { billingHostAllowed } from "../lib/host";

const ref = "a".repeat(20);
const pool = "aws-0-ap-south-1.pooler.supabase.com";
const url = (role: string, host: string, port: number) =>
  new URL(`postgresql://${role}:dummy@${host}:${port}/postgres`);

it("pins staging pool and direct connections to the selected project", () => {
  const login = "gymos_runtime." + ref;
  const db = url(login, pool, 6543);
  expect(runtimeDatabaseAllowed(db, true, ref)).toBe(true);
  expect(runtimeDatabaseAllowed(db, true, "b".repeat(20))).toBe(false);
  expect(
    runtimeDatabaseAllowed(
      url("gymos_runtime", "db." + ref + ".supabase.co", 5432),
      true,
      ref,
    ),
  ).toBe(true);
  expect(
    runtimeDatabaseAllowed(url(login, pool + ".invalid", 6543), true, ref),
  ).toBe(false);
  expect(
    runtimeDatabaseAllowed(url("postgres." + ref, pool, 5432), true, ref),
  ).toBe(false);
  expect(runtimeDatabaseAllowed(db, false)).toBe(false);
  db.search = "sslmode=disable";
  expect(runtimeDatabaseAllowed(db, true, ref)).toBe(false);
});
it("accepts the exact staging webhook alias only on the staging preview", () => {
  const host = "gymos-git-staging-example.vercel.app";
  const env = {
    APP_ENV: "staging",
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "staging",
    VERCEL_BRANCH_URL: host,
  };
  expect(billingHostAllowed(host, env)).toBe(true);
  expect(billingHostAllowed("other.vercel.app", env)).toBe(false);
  expect(
    billingHostAllowed(host, { ...env, VERCEL_GIT_COMMIT_REF: "other" }),
  ).toBe(false);
  expect(billingHostAllowed(host, { ...env, VERCEL_ENV: "production" })).toBe(
    false,
  );
  expect(billingHostAllowed("admin.localhost", {})).toBe(true);
});

it("keeps the isolated webhook build separate from full app auth", async () => {
  const { deploymentMode, validateEnvironment } = await import("../lib/env");
  const env = {
    APP_ENV: "staging",
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "staging",
    VERCEL_BRANCH_URL: "gymos-staging.vercel.app",
    GYMOS_PREVIEW_SCOPE: "webhook",
    STAGING_SUPABASE_REF: ref,
    GYMOS_RUNTIME_URL: "fixture",
    GYMOS_SUPABASE_CA: "fixture",
    RAZORPAY_TEST_ACCOUNT: "fixture",
    RAZORPAY_WEBHOOK_SECRET: "fixture",
  };
  expect(deploymentMode(env)).toBe("webhook");
  expect(() => validateEnvironment(env)).toThrow();
  for (const key of Object.keys(env)) {
    expect(() => deploymentMode({ ...env, [key]: undefined })).toThrow();
  }
  expect(() => deploymentMode({ ...env, VERCEL_ENV: "production" })).toThrow();
  expect(() =>
    deploymentMode({ ...env, VERCEL_GIT_COMMIT_REF: "main" }),
  ).toThrow();
});

it("confines the authenticated app preview to its own branch and origin", async () => {
  const { deploymentMode } = await import("../lib/env");
  const env = {
    APP_ENV: "staging",
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "staging-app",
    VERCEL_BRANCH_URL: "accounts-gymos.vercel.app",
    GYMOS_PREVIEW_SCOPE: "app",
    APP_ORIGIN: "https://accounts-gymos.vercel.app",
    STAGING_SUPABASE_REF: ref,
    NEXT_PUBLIC_SUPABASE_URL: "https://" + ref + ".supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    GYMOS_RUNTIME_URL: "fixture",
    GYMOS_SUPABASE_CA: "fixture",
    GYMOS_BASE_HOST: "preview.gymos.invalid",
    GYMOS_PLATFORM_HOST: "admin.preview.gymos.invalid",
  };
  expect(deploymentMode(env)).toBe("app");
  expect(billingHostAllowed(env.VERCEL_BRANCH_URL, env)).toBe(false);
  expect(() =>
    deploymentMode({ ...env, VERCEL_GIT_COMMIT_REF: "staging" }),
  ).toThrow();
  expect(() =>
    deploymentMode({ ...env, APP_ORIGIN: "https://other.vercel.app" }),
  ).toThrow();
  expect(() =>
    deploymentMode({
      ...env,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_fake",
    }),
  ).toThrow();
});

it("enables split checkout only on the protected staging application", async () => {
  const { testCheckoutConfigured } = await import("../lib/env");
  const env = {
    APP_ENV: "staging",
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "staging-app",
    GYMOS_PREVIEW_SCOPE: "app",
    GYMOS_TEST_WORKER: "enabled",
  };
  expect(testCheckoutConfigured(env)).toBe(true);
  for (const key of Object.keys(env))
    expect(testCheckoutConfigured({ ...env, [key]: undefined })).toBe(false);
  expect(testCheckoutConfigured({ ...env, VERCEL_ENV: "production" })).toBe(false);
  expect(testCheckoutConfigured({ RAZORPAY_WEBHOOK_SECRET: "local" })).toBe(true);
});
