import { readFile, stat } from "node:fs/promises";
import postgres from "postgres";
import { mailTls } from "../supabase/functions/_shared/mail-tls.ts";
import { z } from "zod";

import { notifyOperator } from "../supabase/functions/_shared/operator.ts";
export { notifyOperator, alertOperator, telegramEndpoint } from "../supabase/functions/_shared/operator.ts";

export function workerTarget(url: URL, ref: string, role: "gymos_monitor" | "gymos_billing") {
  if (!/^[a-z0-9]{20}$/.test(ref) || !["postgres:", "postgresql:"].includes(url.protocol)
      || url.pathname !== "/postgres" || !url.password || url.search || url.hash) return false;
  if (url.hostname === "db." + ref + ".supabase.co")
    return url.username === role && ["", "5432"].includes(url.port);
  return /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname)
    && ["5432", "6543"].includes(url.port) && url.username === role + "." + ref;
}

async function run() {
  const env = process.env;
  const monitor = z.enum(["monitor", "settlement"]).parse(process.argv[2]) === "monitor";
  const target = new URL((monitor ? env.GYMOS_MONITOR_URL : env.GYMOS_BILLING_URL) ?? "");
  if (env.APP_ENV !== "staging" || !workerTarget(target, env.STAGING_SUPABASE_REF ?? "",
    monitor ? "gymos_monitor" : "gymos_billing")) throw Error();
  const sql = postgres(target.href, { max: 1, ssl: monitor ? mailTls : "verify-full", prepare: false,
    connect_timeout: 5, onnotice: () => {} });
  try {
    if (monitor) {
      const [row] = await sql`select gymos.monitor_tick() as notice`;
      if (!row) throw Error();
      if (row.notice) {
        const event = await notifyOperator(row.notice, {
          GYMOS_TELEGRAM_TOKEN: env.GYMOS_TELEGRAM_TOKEN,
          GYMOS_TELEGRAM_CHAT_ID: env.GYMOS_TELEGRAM_CHAT_ID,
          GYMOS_ALERT_URL: env.GYMOS_ALERT_URL,
        });
        await sql`select gymos.monitor_ack(${event.incident},${event.event})`;
      }
    } else {
      const file = z.string().min(1).parse(env.GYMOS_SETTLEMENT_FILE);
      if ((await stat(file)).size > 12000000) throw Error();
      const report = z.strictObject({
        account: z.string().min(4), day: z.iso.date(),
        entries: z.array(z.strictObject({
          id: z.string().regex(/^[A-Za-z0-9_]{1,128}$/),
          paise: z.number().int().refine(n => n !== 0), currency: z.literal("INR"),
        })).max(100000),
      }).parse(JSON.parse(await readFile(file, "utf8")));
      if (report.account !== env.RAZORPAY_TEST_ACCOUNT) throw Error();
      const [result] = await sql`select gymos.reconcile_settlement(
        ${report.account},${report.day},${sql.json(report.entries)}) as issues`;
      if (!result || Number(result.issues) !== 0) throw Error();
    }
  } finally {
    await sql.end();
  }
}

if (import.meta.main) run().catch(() => {
  console.error("Automation incomplete. Check restricted operational diagnostics.");
  process.exitCode = 1;
});
