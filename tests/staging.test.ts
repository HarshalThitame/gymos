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
  const alias = "gymcrest-admin-qa-example.vercel.app";
  const admin = { ...env, GYMOS_PREVIEW_ADMIN_HOST: alias };
  expect(deploymentMode(admin)).toBe("app");
  for (const override of [
    { VERCEL_BRANCH_URL: alias, APP_ORIGIN: "https://" + alias },
    { VERCEL_URL: alias }, { VERCEL_PROJECT_PRODUCTION_URL: alias },
    { GYMOS_PREVIEW_SCOPE: "webhook" }, { VERCEL_GIT_COMMIT_REF: "main" },
    { VERCEL_ENV: "production" }, { APP_ENV: "production" },
    ...["", "admin.vercel.app", "*.vercel.app", alias + ".invalid", "https://" + alias,
      alias + ":443", "gymcrest-admin-qa--.vercel.app"].map(GYMOS_PREVIEW_ADMIN_HOST => ({ GYMOS_PREVIEW_ADMIN_HOST })),
  ]) expect(() => deploymentMode({ ...admin, ...override })).toThrow(/Admin alias/);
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

it("keeps preview accounts, gym aliases and Admin separate", async () => {
  const { resolvePreviewHost } = await import("../lib/host");
  const admin = "gymcrest-admin-qa-example.vercel.app";
  const gym = "gym-example.vercel.app";
  const accounts = "accounts-example.vercel.app";
  const env = {
    APP_ENV: "staging", VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "staging-app", GYMOS_PREVIEW_SCOPE: "app",
    VERCEL_BRANCH_URL: accounts, APP_ORIGIN: "https://" + accounts,
    GYMOS_PREVIEW_ADMIN_HOST: admin,
  };
  const lookup = async (host: string) => host === gym;
  expect(await resolvePreviewHost(accounts, env, lookup)).toBe("@accounts");
  expect(await resolvePreviewHost(gym, env, lookup)).toBe(gym);
  expect(await resolvePreviewHost(admin, env, lookup)).toBe("@platform");
  expect(await resolvePreviewHost(admin, env, async () => true)).toBeNull();
  expect(await resolvePreviewHost(admin, { ...env, GYMOS_PREVIEW_ADMIN_HOST: undefined }, lookup)).toBeNull();
  for (const host of ["other.vercel.app", "admin.preview.gymos.invalid", "admin.localhost", admin + ".invalid"])
    expect(await resolvePreviewHost(host, env, lookup)).toBeNull();
  await expect(resolvePreviewHost(admin, env, async () => { throw Error("Database unavailable"); })).rejects.toThrow();
  expect(billingHostAllowed(admin, env)).toBe(false);
});

it("rejects misplaced or ambiguous Admin overrides before build", async () => {
  const { deploymentMode } = await import("../lib/env");
  const alias = "gymcrest-admin-qa-example.vercel.app";
  for (const mode of ["production", "development", "demo"])
    expect(() => deploymentMode({ APP_ENV: mode, GYMOS_PREVIEW_ADMIN_HOST: alias })).toThrow(/Admin alias/);
});
