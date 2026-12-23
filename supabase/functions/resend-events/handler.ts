import { Webhook } from "svix";
import { z } from "zod";

const event = z.object({
  type: z.string().max(80),
  data: z.object({
    email_id: z.uuid(),
    from: z.string().max(512),
    bounce: z.object({ type: z.string().max(60) }).optional(),
  }),
});
const outcomes = new Map([
  ["email.delivered", "delivered"], ["email.delivery_delayed", "delayed"],
  ["email.failed", "failed"], ["email.complained", "complained"],
  ["email.suppressed", "suppressed"],
]);
const statuses = new Map([
  ["applied", 204], ["duplicate", 204], ["ignored", 204],
  ["conflict", 409], ["unmatched", 503],
]);
const reply = (status: number) =>
  new Response(null, { status, headers: { "cache-control": "no-store" } });

export type ReceiptStore = {
  allow(): Promise<boolean>;
  receive(id: string, digest: string, provider: string, outcome: string): Promise<string>;
};

export function resendHandler(secret: string, store: ReceiptStore) {
  if (!/^whsec_[A-Za-z0-9+/]{22,}={0,2}$/.test(secret)) throw Error("Invalid signing key");
  const verifier = new Webhook(secret);
  return async (req: Request) => {
    if (req.method !== "POST") return reply(405);
    const id = req.headers.get("svix-id") ?? "";
    const timestamp = req.headers.get("svix-timestamp") ?? "";
    const signature = req.headers.get("svix-signature") ?? "";
    if (!req.body || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) ||
        !/^\d{10}$/.test(timestamp) || !signature || signature.length > 1024) return reply(400);
    if (Number(req.headers.get("content-length")) > 262144) return reply(413);
    try {
      if (!(await store.allow())) return reply(429);
      const reader = req.body.getReader();
      const bytes = new Uint8Array(262144);
      let size = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (size + value.length > bytes.length) {
          await reader.cancel();
          return reply(413);
        }
        bytes.set(value, size);
        size += value.length;
      }
      const raw = bytes.subarray(0, size);
      let payload: unknown;
      try {
        const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
        verifier.verify(text, {
          "svix-id": id, "svix-timestamp": timestamp, "svix-signature": signature,
        });
        payload = JSON.parse(text);
      } catch { return reply(401); }
      const parsed = event.safeParse(payload);
      if (!parsed.success) return reply(400);
      const { type, data } = parsed.data;
      if (!/^(?:[^<>\r\n]*<notifications@gymos\.harshalcreative\.site>|notifications@gymos\.harshalcreative\.site)$/i.test(data.from.trim()))
        return reply(204);
      const outcome = type === "email.bounced"
        ? (data.bounce?.type === "Permanent" ? "bounced" : "failed")
        : outcomes.get(type);
      if (!outcome) return reply(204);
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
        v => v.toString(16).padStart(2, "0")).join("");
      const result = await store.receive(id, digest, data.email_id, outcome);
      return reply(statuses.get(result) ?? 503);
    } catch { return reply(503); }
  };
}
