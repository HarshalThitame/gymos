import postgres from "postgres";
import { mailTls } from "../_shared/mail-tls.ts";
import { signedTick } from "../_shared/signed-tick.ts";
import { notifyOperator } from "../_shared/operator.ts";

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Promise<Response>): void;
};

const ref = "rvgwcajtzkzjhgdzggum";
function configure() {
  const env = (key: string) => Deno.env.get(key) ?? "";
  if (env("APP_ENV") !== "staging" || env("STAGING_SUPABASE_REF") !== ref ||
    env("SUPABASE_URL") !== "https://" + ref + ".supabase.co") throw Error();
  const password = env("GYMOS_WATCH_PASSWORD");
  if (!/^[a-f0-9]{64}$/.test(password)) throw Error();
  const sql = postgres({
    host: "aws-0-ap-northeast-2.pooler.supabase.com", port: 6543,
    username: "gymos_watch_worker." + ref, password, database: "postgres",
    ssl: mailTls, prepare: false, max: 1, idle_timeout: 10, connect_timeout: 6, onnotice: () => {},
  });
  const config = {
    GYMOS_TELEGRAM_TOKEN: env("GYMOS_TELEGRAM_TOKEN"),
    GYMOS_TELEGRAM_CHAT_ID: env("GYMOS_TELEGRAM_CHAT_ID"),
  };
  return signedTick("monitor", env("GYMOS_WATCH_SECRET"), async nonce => {
    const [row] = await sql`select gymos_watch.consume(${nonce}) as valid`;
    return row?.valid === true;
  }, async () => {
    const [row] = await sql`select gymos_watch.poll() as events`;
    if (!row) throw Error();
    let failed = false;
    for (const channel of ["mail", "operations"] as const) {
      const event = row.events[channel];
      if (!event) continue;
      try {
        const sent = await notifyOperator(event, config, fetch, channel);
        await sql`select gymos_watch.ack(${channel},${sent.incident},${sent.event})`;
      } catch { failed = true; }
    }
    if (failed) throw Error();
    return true;
  });
}

if (typeof Deno !== "undefined") {
  try { Deno.serve(configure()); }
  catch { Deno.serve(async () => new Response(null, {status: 503})); }
}
