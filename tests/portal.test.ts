import { expect, it } from "vitest";
import {
  invitation,
  portalAction,
  tokenPattern,
} from "../features/member-portal/schema";
const invite = {
  action: "invite",
  email: "member@example.org",
  branch: "9cedcddb-4ef9-4f47-89b3-05444f51ebf9",
  role: "member",
};
it("normalizes the exact member number without dropping leading zeros", () =>
  expect(invitation.parse({ ...invite, number: " 00-m " }).number).toBe(
    "00-M",
  ));
it.each([
  {},
  { number: " " },
  { number: "1/2" },
  { number: "1", role: "manager" },
  { number: "1", profile: "other" },
])("rejects unsafe linking %j", (patch) =>
  expect(invitation.safeParse({ ...invite, ...patch }).success).toBe(false),
);
it.each(["branch", "tenant", "profile", "number", "member"])(
  "rejects client-selected %s",
  (key) =>
    expect(
      portalAction.safeParse({ action: "portal", [key]: "other" }).success,
    ).toBe(false),
);
it.each([
  "https://example.org",
  "A".repeat(64),
  "a".repeat(63),
  "a".repeat(65),
])("ignores non-desk QR %s", (value) =>
  expect(tokenPattern.test(value)).toBe(false),
);
