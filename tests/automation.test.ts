import { expect, it, vi } from "vitest";
import { alertOperator, notifyOperator, workerTarget } from "../jobs/automation";

it("retries an outage with an identical redacted incident key", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response());
  const url = "https://ops.example.invalid/incoming";
  const event = { incident: "42", event: "open" };
  await expect(alertOperator(event, url, request)).rejects.toThrow();
  await expect(alertOperator(event, url, request)).resolves.toEqual(event);
  for (const [, options] of request.mock.calls)
    expect(options).toMatchObject({ redirect: "error", body: JSON.stringify(event),
      headers: { "Idempotency-Key": "gymos-staging-42-open" } });
  await expect(alertOperator({ ...event, email: "private" }, url, request)).rejects.toThrow();
  await expect(alertOperator(event, "http://localhost", request)).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(2);
});

it("isolates the alert login from settlement and other projects", () => {
  const ref = "x".repeat(20);
  const db = new URL("postgres://gymos_monitor:fixture@db." + ref + ".supabase.co/postgres");
  expect(workerTarget(db, ref, "gymos_monitor")).toBe(true);
  expect(workerTarget(db, ref, "gymos_billing")).toBe(false);
  expect(workerTarget(db, "a".repeat(20), "gymos_monitor")).toBe(false);
});

const telegram = { GYMOS_TELEGRAM_TOKEN: "123:" + "x".repeat(35), GYMOS_TELEGRAM_CHAT_ID: "456" };
const receipt = { ok: true, result: { message_id: 10, chat: { type: "private", id: 456 } } };

it.each(["open", "recovered"])("retries Telegram %s without disclosing worker details", async event => {
  const notice = { incident: "42", event };
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(receipt));
  await expect(notifyOperator(notice, telegram, request)).rejects.toThrow("Telegram alert failed");
  await expect(notifyOperator(notice, telegram, request)).resolves.toEqual(notice);
  expect(request.mock.calls[0]?.[0]).toBe("https://api.telegram.org/bot" + telegram.GYMOS_TELEGRAM_TOKEN + "/sendMessage");
  for (const [, options] of request.mock.calls) {
    expect(options?.redirect).toBe("error");
    expect(JSON.parse(String(options?.body))).toEqual({ chat_id: 456, protect_content: true,
      text: expect.stringContaining(event === "open" ? "#42\n⚠️ Issue detected." : "#42\n✅ Recovered.") });
  }
});

it("rejects false, misdirected and malformed Telegram receipts", async () => {
  const notice = { incident: "42", event: "open" };
  for (const body of [{ ok: false }, {}, ...[{ type: "private", id: 457 }, { type: "group", id: 456 }]
    .map(chat => ({ ok: true, result: { ...receipt.result, chat } }))]) {
    await expect(notifyOperator(notice, telegram, async () => Response.json(body))).rejects.toThrow("Telegram alert failed");
  }
});

it("fails closed on ambiguous destinations and non-private IDs", async () => {
  const request = vi.fn<typeof fetch>();
  for (const config of [{ ...telegram, GYMOS_ALERT_URL: "https://example.invalid" },
    { ...telegram, GYMOS_TELEGRAM_CHAT_ID: "-123" }, { GYMOS_TELEGRAM_TOKEN: telegram.GYMOS_TELEGRAM_TOKEN }])
    await expect(notifyOperator({ incident: "42", event: "open" }, config, request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
});

it("distinguishes independent email incidents from global incidents with the same ID", async () => {
  const request = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(receipt));
  for (const channel of ["mail", "operations"] as const) {
    await notifyOperator({ incident: "1", event: "open" }, telegram, request, channel);
  }
  const messages = request.mock.calls.map(([, options]) => JSON.parse(String(options?.body)).text);
  expect(messages[0]).toContain("Email · #1");
  expect(messages[1]).toContain("Automation · #1");
});
