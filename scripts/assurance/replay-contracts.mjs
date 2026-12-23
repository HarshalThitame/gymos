// Offline only. Materialize reviewed TS schemas from the immutable baseline and working tree.
import process from "node:process";
import console from "node:console";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const base = "78111f4957dbf422989446b9aca17cc39137fc62";
const branch = "5d442340-20b1-42ff-9ccd-dfb110ec39cb";
const scoped = (action, op, fields = {}) => ({ action, branch, command: { op, ...fields } });
const cases = [
  ["members", "memberAction", scoped("members", "list", { status: "all", query: "" })],
  ["attendance", "attendanceAction", scoped("attendance", "list")],
  ["memberships", "contractAction", scoped("contracts", "list", { number: "M-01" })],
  ["finance", "financeAction", scoped("finance", "list", { number: "M-01" })],
  ["crm", "leadsAction", scoped("leads", "list")],
  ["analytics", "reportAction", { action: "reports", branch }],
  ["website-builder", "websiteAction", scoped("website", "read")],
  ["operations", "operationsAction", { action: "operations", command: { op: "list", tab: "support", page: 0 } }],
  ["member-portal", "portalAction", { action: "portal" }],
  ...["manager", "member", "reception"].map(role => ["member-portal", "invitation", {
    action: "invite", role, email: "USER@example.invalid", branch, ...(role === "member" ? { number: "m-01" } : {}),
  }]),
];
const root = mkdtempSync(join(process.cwd(), ".replay-"));
try {
  writeFileSync(join(root, "package.json"), JSON.stringify({ type: "module" }));
  const results = [];
  for (const version of [base, "candidate"]) {
    const output = [];
    for (const [feature, name, body] of cases) {
      const path = "features/" + feature + "/schema.ts";
      const dir = join(root, version, feature);
      mkdirSync(dir, { recursive: true });
      const source = version === base ? execFileSync("git", ["show", base + ":" + path], { encoding: "utf8" }) : readFileSync(path, "utf8");
      const file = join(dir, "schema.ts");
      writeFileSync(file, source.replace('"../members/schema"', '"../members/schema.ts"'));
      const schema = (await import(pathToFileURL(file).href))[name];
      output.push(schema.parse(body));
      assert.equal(schema.safeParse({ ...body, tenant: branch }).success, false);
    }
    results.push(output);
  }
  assert.deepEqual(...results);
  console.log(base, cases.length, "normalized requests matched and tenant overrides rejected in both versions");
} finally {
  rmSync(root, { recursive: true, force: true });
}
