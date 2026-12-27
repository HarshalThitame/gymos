export type TicketFilter = "all" | "open" | "closed";

// The existing list returns 20 records and a lookahead. Resume at the
// first unconsumed offset so matches crossing source pages are never lost.
export async function ticketPage<T extends { closed: boolean }>(
  read: (page: number) => Promise<T[]>,
  filter: Exclude<TicketFilter, "all">,
  offset: number,
) {
  const rows: T[] = [];
  for (let reads = 0; reads < 5; reads++) {
    const page = Math.floor(offset / 20);
    const batch = await read(page);
    for (const item of batch.slice(offset % 20, 20)) {
      if (item.closed === (filter === "closed")) {
        if (rows.length === 20) return { rows, next: offset };
        rows.push(item);
      }
      offset++;
    }
    if (batch.length <= 20 || page === 100000) return { rows, next: null };
  }
  return { rows, next: offset };
}
