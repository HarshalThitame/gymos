import { expect, it } from "vitest";
import { deliver, mailDatabaseAllowed } from "../jobs/renewals";

it("limits the renewal worker to the configured staging database", () => {
  const ref = "a".repeat(20);
  const direct = new URL("postgres://gymos_mail:fixture@db." + ref + ".supabase.co/postgres");
  expect(mailDatabaseAllowed(direct, ref)).toBe(true);
  expect(mailDatabaseAllowed(direct, "b".repeat(20))).toBe(false);
  direct.username = "gymos_runtime";
  expect(mailDatabaseAllowed(direct, ref)).toBe(false);
  const pool = new URL("postgres://gymos_mail." + ref + ":fixture@aws-0-region.pooler.supabase.com:6543/postgres");
  expect(mailDatabaseAllowed(pool, ref)).toBe(true);
  pool.search = "?sslmode=disable";
  expect(mailDatabaseAllowed(pool, ref)).toBe(false);
});

it("rejects off-list recipients without provider contact", async () => {
  let contacted = false;
  const result = await deliver("job", {
    email: "other@example.org", gym: "Studio", last: "2027-01-01", days: 1,
  }, {
    recipients: new Set(["test@example.org"]),
    key: "fixture",
    from: "desk@example.org",
    request: async () => {
      contacted = true;
      throw Error("unexpected call");
    },
  });
  expect(contacted).toBe(false);
  expect(result.state).toBe("failed");
});
