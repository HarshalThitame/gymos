import { expect, it, vi } from "vitest";
import { attemptEmail, dispatchEmail } from "../jobs/email-outbox";

const job = crypto.randomUUID();
const message = {
  tenant: crypto.randomUUID(), branch: crypto.randomUUID(), source: crypto.randomUUID(),
  revision: 1, email: "test@example.org", event: "receipt",
};
const allowed = new Set([message.email]);

it("keeps one provider key across explicit retries", async () => {
  const id = crypto.randomUUID();
  const send = vi.fn().mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ id }));
  expect((await attemptEmail(job, message, allowed, send)).state).toBe("retry");
  expect(await attemptEmail(job, message, allowed, send)).toEqual({ state: "accepted", provider: id });
  expect(send.mock.calls.map(args => args[1])).toEqual(Array(2).fill("gymos/email/" + job));
});

it.each([{ branch: null }, { email: "off@example.org" }, { event: "marketing" },
  { tenant: "" }, { token: "unexpected" }])("rejects invalid or unapproved envelopes", async change => {
  const send = vi.fn();
  expect((await attemptEmail(job, { ...message, ...change }, allowed, send)).state).toBe("cancelled");
  expect(send).not.toHaveBeenCalled();
});

it.each([401, 422, 500, 409, 200, 0])("handles provider outcome %i", async status => {
  const result = await attemptEmail(job, message, allowed, async () => {
    if (!status) throw Error("timeout");
    return Response.json({}, { status });
  });
  expect(result.state).toBe([401, 422].includes(status) ? "failed" : "uncertain");
});

it.each([true, false])("renders only scoped billing facts before provider contact (%s)", async valid => {
  const lease = crypto.randomUUID();
  const providerId = crypto.randomUUID();
  const tx = vi.fn().mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ payload: message }])
    .mockResolvedValueOnce([{ brand: valid ? { gym: "Summit", paise: "5000" } : {} }])
    .mockResolvedValueOnce([]);
  const sql = Object.assign(vi.fn().mockResolvedValue([{ job: { id: job, lease } }]), {
    begin: (work: (transaction: typeof tx) => Promise<void>) => work(tx),
  });
  const send = vi.fn().mockResolvedValue(Response.json({ id: providerId }));
  await dispatchEmail(sql as unknown as Parameters<typeof dispatchEmail>[0], allowed, send);
  if (valid) {
    const body = send.mock.calls[0]?.[0];
    expect(body.html).toContain("₹50.00");
    expect(body.to).toEqual([message.email]);
    expect(JSON.stringify(body)).not.toContain(message.source);
    expect(tx.mock.calls.at(-1)?.slice(1)).toEqual([job, lease, "accepted", providerId]);
  } else {
    expect(send).not.toHaveBeenCalled();
    expect(tx.mock.calls.at(-1)?.[0].join("")).toContain("'failed'");
  }
});
