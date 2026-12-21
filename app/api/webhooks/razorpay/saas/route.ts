import { createHash } from "node:crypto";
import { canonicalHost, billingHostAllowed } from "@/lib/host";
import { runtimePool } from "@/server/access";
import { verifyEvent } from "@/server/razorpay";

export async function POST(req: Request) {
  const staging = process.env.APP_ENV === "staging";
  const host = canonicalHost(req.headers, staging);
  const account = process.env.RAZORPAY_TEST_ACCOUNT,
    secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const id = req.headers.get("x-razorpay-event-id") ?? "";
  const ip = staging ? req.headers.get("x-vercel-forwarded-for") : "loopback";
  const respond = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!account || !secret || !host || !ip) return respond(503);
  try {
    if (!billingHostAllowed(host, process.env)) return respond(404);
    const sql = runtimePool();
    if (!sql) return respond(503);
    const digest = (v: string | Buffer) =>
      createHash("sha256").update(v).digest("hex");
    const [limit] =
      await sql`select gymos.throttle(${digest("razorpay:" + ip)},300) as ok`;
    if (!limit?.ok) return respond(429);
    // Staging-only aggregate counters. Never persist rejected bodies or headers.
    const reject = async (reason: string) => {
      if (staging)
        await sql`select gymos.throttle(${digest("hook-rejected:" + reason)},300)`;
      return respond(400);
    };
    if (!req.body) return reject("empty");
    if (!/^[\w-]{1,128}$/.test(id)) return reject(id ? "id" : "missing-id");
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 262144) {
        await reader.cancel();
        return respond(413);
      }
      chunks.push(value);
    }
    const raw = Buffer.concat(chunks);
    let data;
    try {
      data = verifyEvent(
        raw,
        req.headers.get("x-razorpay-signature") ?? "",
        account,
        secret,
        process.env.RAZORPAY_PREVIOUS_SECRET,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "Account mismatch") return reject("account");
      if (message === "Invalid proof")
        return reject(req.headers.has("x-razorpay-signature") ? "proof" : "missing-proof");
      return reject("payload");
    }
    const [receipt] =
      await sql`select gymos.billing_receive(${account},${id},${digest(raw)},${sql.json(data)}) as ok`;
    return respond(receipt?.ok ? 204 : 409);
  } catch {
    return respond(503);
  }
}
