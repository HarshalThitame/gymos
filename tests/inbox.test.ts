import { expect, it } from "vitest";
import { ticketPage } from "../features/operations/inbox";

it("filters across pages without losing lookahead or duplicating matches", async () => {
  const records = Array.from({ length: 97 }, (_, id) => ({
    id,
    closed: id % 3 === 0,
  }));
  for (const filter of ["open", "closed"] as const) {
    const seen: typeof records = [];
    let offset: number | null = 0;
    while (offset !== null) {
      const result: { rows: typeof records; next: number | null } = await ticketPage(
        async (n) => records.slice(n * 20, n * 20 + 21),
        filter,
        offset,
      );
      seen.push(...result.rows);
      offset = result.next;
    }
    expect(seen).toEqual(
      records.filter((r) => r.closed === (filter === "closed")),
    );
  }
});
it("bounds a sparse search and continues at the next unread ticket", async () => {
  const records = Array.from({ length: 101 }, (_, id) => ({
    id,
    closed: id === 100,
  }));
  const read = async (n: number) => records.slice(n * 20, n * 20 + 21);
  expect(await ticketPage(read, "closed", 0)).toEqual({ rows: [], next: 100 });
  expect(await ticketPage(read, "closed", 100)).toEqual({
    rows: [records[100]],
    next: null,
  });
});
it("propagates access loss during paging", async () => {
  await expect(
    ticketPage(
      async (n) => {
        if (n) throw Error("Revoked");
        return Array(21).fill({ closed: false });
      },
      "closed",
      0,
    ),
  ).rejects.toThrow("Revoked");
});
