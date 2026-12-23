import { it, expect } from "vitest";
import { fitnessAction } from "../features/fitness/schema";
import { invitation } from "../features/member-portal/schema";

const branch = "9cedcddb-4ef9-4f47-89b3-05444f51ebf9";
const parse = (command: unknown) =>
  fitnessAction.safeParse({ action: "fitness", branch, command }).success;
const subject = { member: "001", assignment: branch };
const day = "2026-12-22";
const entry = { ...subject, revision: 0, day };
const measure = { ...entry, op: "measure", metric: "weight", unit: "kg", value: 70.25 };
const workout = {
  ...subject, op: "workout", revision: 0, effective: day, publish: true,
  items: [{ exercise: branch, sets: 3, reps: 10 }],
};

it("allows trainer invitations without member identifiers", () => {
  const invite = { action: "invite", branch, email: "coach@example.org", role: "trainer" };
  expect(invitation.safeParse(invite).success).toBe(true);
  expect(invitation.safeParse({ ...invite, number: "001" }).success).toBe(false);
});
it.each([
  measure, workout, { ...entry, op: "log", plan: branch, position: 1, reps: [8, 9] },
  { ...measure, metric: "waist", unit: "cm" },
  { ...measure, metric: "bodyFat", unit: "%" },
  { ...subject, op: "note", body: "Checked form" },
  { op: "mine" }, { op: "roster" },
])("accepts %j", (command) => expect(parse(command)).toBe(true));

it.each([
  { ...measure, unit: "lb" }, { ...measure, value: -1 }, { ...measure, value: 70.001 },
  { ...measure, metric: "bodyFat", unit: "%", value: 101 },
  { ...measure, day: "2026-02-29" }, { ...measure, author: branch },
  { ...workout, revision: -1 }, { ...workout, items: [] },
  { ...workout, items: [{ ...workout.items[0], sets: 0 }] },
  { ...workout, publish: "false" }, { ...workout, notes: "hidden" },
  { op: "mine", member: "001" }, { op: "history", member: "001" },
  { op: "assign", trainer: branch, member: "001", previous: null, start: day, end: day },
  { ...subject, op: "note", body: " " }, { ...subject, op: "note", body: "a\u0000b" },
])("rejects %j", (command) => expect(parse(command)).toBe(false));
