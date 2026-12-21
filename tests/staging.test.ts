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
