import { hosted } from "@/lib/env";
import { createHash } from "node:crypto";
import { authority } from "@/lib/host";
import { marketingHost } from "@/server/marketing";
import { runtimePool } from "@/server/access";
import { callback } from "@/features/marketing/model";
const reply = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  const secure = hosted();
  if (!marketingHost(authority(req.headers, secure))) return reply(403);
  const size = Number(req.headers.get("content-length"));
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > 4096 ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply(400);
  const ip = secure ? req.headers.get("x-vercel-forwarded-for") : "loopback";
  if (!ip) return reply(403);
  try {
    const sql = runtimePool();
    if (!sql) return reply(503);
    async function allowed(key: string, limit: number) {
      const hash = createHash("sha256")
        .update("marketing:" + key)
        .digest("hex");
      const [r] = await sql!`select gymos.throttle(${hash},${limit}) ok`;
      return r?.ok === true;
    }
    if (!(await allowed("ip:" + ip, 15))) return reply(429);
    const parsed = callback.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return reply(400);
    const { gym, city, phone, needs, channel } = parsed.data;
    if (!(await allowed("phone:" + phone, 3))) return reply(429);
    await sql.begin(async (tx) => {
      await tx`select set_config('gymos.host','@marketing',true)`;
      await tx`select gymos.request_demo(${gym},${city},${phone},${needs},${channel})`;
    });
    return reply(202);
  } catch {
    return reply(503);
  }
}
