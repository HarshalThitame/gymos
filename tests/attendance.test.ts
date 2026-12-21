import { it, expect } from "vitest";
import { attendanceAction } from "../features/attendance/schema";
const branch = "9cedcddb-4ef9-4f47-89b3-05444f51ebf9";
const scan = { op: "scan", token: "b".repeat(64) };
const valid = (command: object) =>
  attendanceAction.safeParse({ action: "attendance", branch, command }).success;
it.each([
  scan,
  { op: "manual", number: "M-1" },
  { op: "rotate", device: branch },
  { op: "checkout", visit: branch },
])("accepts $op", (c) => {
  expect(valid(c)).toBe(true);
});
it.each([
  { ...scan, number: "1" },
  { ...scan, reason: "override" },
  { op: "scan", token: "short" },
  { op: "list", tenant_id: branch },
  { op: "manual", number: "1", reason: " " },
  { op: "manual", number: "!" },
  { op: "rotate", device: branch, digest: "x" },
  { op: "checkout", visit: "1" },
])("rejects malformed or forged $op", (c) => {
  expect(valid(c)).toBe(false);
});
