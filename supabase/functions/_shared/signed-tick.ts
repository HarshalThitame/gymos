import { createHmac, timingSafeEqual } from "node:crypto";

export function signedTick(scope: "mail" | "monitor" | "verify", secret: string, consume: (nonce: string) => Promise<boolean>, run: () => Promise<boolean>) {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(secret)) throw Error("Invalid scheduler credential");

  return async (req: Request) => {
    const reply = (status: number) => new Response(null, {status, headers: {"cache-control":"no-store"}});
    if (req.method !== "POST") return reply(405);
    const nonce = req.headers.get("x-gymos-nonce") ?? "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(nonce)) return reply(401);
    const expected = new TextEncoder().encode(createHmac("sha256",secret).update("gymos:"+scope+"-tick:"+nonce).digest("hex"));
    const actual = new TextEncoder().encode(req.headers.get("x-gymos-scheduler") ?? "");
    if (actual.length !== expected.length || !timingSafeEqual(actual,expected)) return reply(401);
    // Caller cannot select recipients, job IDs, times, or templates.
    try {
      if (!await consume(nonce)) return reply(401);
      return reply(await run() ? 204 : 202);
    }
    catch { return reply(503); }
  };
}
