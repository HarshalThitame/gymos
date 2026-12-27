import { it, expect, vi } from "vitest";
import { Webhook } from "svix";
import { resendHandler } from "../supabase/functions/resend-events/handler";
import { receiptDatabase } from "../supabase/functions/resend-events/index";

const secret = "whsec_" + Buffer.from(crypto.randomUUID()).toString("base64");
const signer = new Webhook(secret);
const provider = crypto.randomUUID();
const sender = "Studio via GYMCREST <notifications@gymos.harshalcreative.site>";
function body(type = "delivered", from = sender, bounce = "Permanent") {
  return JSON.stringify({ type: "email." + type, data: {
    email_id: provider, from, bounce: { type: bounce }, to: ["private@example.org"],
  } });
}
function request(raw: string, age = 0, tamper = "") {
  const time = new Date(Date.now() - age * 1000);
  return new Request("https://example.invalid", { method: "POST", body: raw + tamper,
    headers: { "svix-id": "msg_test", "svix-timestamp": String(Math.floor(time.getTime()/1000)),
      "svix-signature": signer.sign("msg_test", time, raw) } });
}
function fixture(result = "applied") {
  const receive = vi.fn(async () => result);
  const allow = vi.fn(async () => true);
  return { receive, allow, handle: resendHandler(secret, { receive, allow }) };
}
it.each([
  ["delivered","delivered"],["delivery_delayed","delayed"],["failed","failed"],
  ["complained","complained"],["suppressed","suppressed"],["bounced","bounced"],
])("authenticates %s and persists only minimal metadata", async (event, state) => {
  const { receive, handle } = fixture();
  expect((await handle(request(body(event)))).status).toBe(204);
  expect(receive).toHaveBeenCalledWith("msg_test",expect.stringMatching(/^[a-f0-9]{64}$/),provider,state);
});
it("does not permanently suppress transient bounces",async () => {
  const {receive,handle}=fixture();
  await handle(request(body("bounced",sender,"Transient")));
  expect(receive).toHaveBeenCalledWith("msg_test",expect.any(String),provider,"failed");
});
it("rejects altered bytes and old or future signatures", async () => {
  const { receive,handle } = fixture();
  for (const r of [request(body(),0," "),request(body(),601),request(body(),-601)])
    expect((await handle(r)).status).toBe(401);
  expect(receive).not.toHaveBeenCalled();
});
it("skips unrelated team traffic and tracking pixels", async () => {
  const { receive,handle } = fixture();
  for (const raw of [body("delivered","other@example.org"),body("opened")])
    expect((await handle(request(raw))).status).toBe(204);
  expect(receive).not.toHaveBeenCalled();
});
it.each([["duplicate",204],["ignored",204],["conflict",409],["unmatched",503]] as const)(
  "responds safely to %s",async (result,status) => {
    expect((await fixture(result).handle(request(body()))).status).toBe(status);
  });
it("bounds size, rate and acknowledgement on storage failure",async () => {
  const {handle,allow,receive}=fixture();
  expect((await handle(request("x".repeat(262145)))).status).toBe(413);
  expect((await handle(request("{}"))).status).toBe(400);
  allow.mockResolvedValueOnce(false);
  expect((await handle(request(body()))).status).toBe(429);
  receive.mockRejectedValueOnce(Error("unavailable"));
  expect((await handle(request(body()))).status).toBe(503);
});
it("requires a dedicated role and matching staging project",() => {
  const ref="a".repeat(20);
  const url="postgres://gymos_receipts:fixture@db."+ref+".supabase.co/postgres";
  expect(receiptDatabase(url,ref)).toBe(url);
  expect(()=>receiptDatabase(url.replace("gymos_receipts","gymos_mail"),ref)).toThrow();
  expect(()=>receiptDatabase(url,"b".repeat(20))).toThrow();
});
