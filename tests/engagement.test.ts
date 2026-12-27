import { expect, it } from "vitest";
import { deliver } from "../jobs/renewals";
import { leadsAction, preferencesAction } from "../features/crm/schema";
const id = "9cedcddb-4ef9-4f47-89b3-05444f51ebf9";
const update = {
  op: "update",
  id,
  revision: 1,
  note: "Call for a tour",
  stage: "visit",
  assignee: id,
  due: "2027-01-03T10:00:00Z",
};
const parse = (command: object) =>
  leadsAction.safeParse({ action: "leads", branch: id, command }).success;
it("requires assignment and a UTC follow-up for open leads", () =>
  expect(parse(update)).toBe(true));
it.each([
  { note: " " },
  { note: "<script>" },
  { assignee: undefined },
  { due: "2027-01-02" },
  { stage: "converted" },
  { stage: "converted", due: undefined, assignee: undefined },
  { stage: "closed" },
  { revision: 0 },
  { actor: id },
  { tenant: id },
])("rejects invalid change %j", (patch) =>
  expect(parse({ ...update, ...patch })).toBe(false),
);
it.each([
  { member: id },
  { email: "me@example.org" },
  { enabled: 1 },
  { purpose: "marketing" },
])("rejects preference injection %j", (patch) =>
  expect(
    preferencesAction.safeParse({ action: "preferences", ...patch }).success,
  ).toBe(false),
);
const letter = {
  email: "me@example.org",
  gym: "Studio",
  last: "2027-01-10",
  days: 1,
};
const send = (request: typeof fetch, payload: unknown = letter) =>
  deliver(id, payload, { from: "gym@example.org", key: "fixture", request });
it("quarantines a timeout", async () =>
  expect(
    (
      await send(async () => {
        throw Error("timeout");
      })
    ).state,
  ).toBe("uncertain"));
it.each([
  [429, "retry"],
  [403, "failed"],
  [500, "uncertain"],
  [408, "uncertain"],
  [200, "uncertain"],
] as const)("classifies %s", async (status, state) =>
  expect((await send(async () => Response.json({}, { status }))).state).toBe(
    state,
  ),
);
it("uses the stable key and a single recipient", async () => {
  let options: RequestInit | undefined;
  const result = await send(async (_, init) => {
    options = init;
    return Response.json({ id });
  });
  expect(result).toEqual({ state: "accepted", id });
  expect(new Headers(options?.headers).get("Idempotency-Key")).toBe(
    "renewal/" + id,
  );
  const message = JSON.parse(String(options?.body));
  expect(message.from).toBe("Studio via GYMCREST <gym@example.org>");
  expect(message.to).toEqual([letter.email]);
  expect(message.text).toContain("1 day.");
});
it("rejects an unexpected offset before provider access", async () => {
  let sent = false;
  const result = await send(
    async () => {
      sent = true;
      return Response.json({ id });
    },
    { ...letter, days: 4 },
  );
  expect(sent).toBe(false);
  expect(result.state).toBe("failed");
});

it("requires adult confirmation and takes the phone only from the enquiry", () => {
  const convert = { op: "convert", id, revision: 3, number: "A01", name: "Ravi Rao", adult: true, reviewed: false };
  expect(parse(convert)).toBe(true);
  expect(parse({ ...convert, adult: false })).toBe(false);
  expect(parse({ ...convert, phone: "+919999999999" })).toBe(false);
  expect(parse({ op: "book", id, revision: 2, at: update.due, assignee: id })).toBe(true);
});
