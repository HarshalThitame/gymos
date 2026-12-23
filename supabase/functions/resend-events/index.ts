import { mailTls } from "../_shared/mail-tls.ts";
import postgres from "postgres";
import { resendHandler } from "./handler.ts";

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

export function receiptDatabase(connection: string, ref: string) {
  const url = new URL(connection);
  if (!/^[a-z0-9]{20}$/.test(ref) || !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.pathname !== "/postgres" || !url.password || url.search || url.hash ||
    !((url.hostname === "db." + ref + ".supabase.co" && url.username === "gymos_receipts" &&
      ["", "5432"].includes(url.port)) ||
      (/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) &&
        url.username === "gymos_receipts." + ref && ["5432", "6543"].includes(url.port))))
    throw Error("Invalid receipt database");
  return url.href;
}

function configuredHandler() {
  const env = (key: string) => Deno.env.get(key) ?? "";
  const ref = env("STAGING_SUPABASE_REF");
  if (env("APP_ENV") !== "staging" || env("SUPABASE_URL") !== "https://" + ref + ".supabase.co")
    throw Error("Invalid staging project");
  const sql = postgres(receiptDatabase(env("GYMOS_RECEIPTS_URL"), ref), {
    max: 1, ssl: mailTls, prepare: false, connect_timeout: 4, idle_timeout: 10,
    onnotice: () => {},
  });
  return resendHandler(env("GYMOS_RESEND_WEBHOOK_SECRET"), {
    async allow() {
      const [row] = await sql`select gymos.receipt_limit() as ok`;
      return row?.ok === true;
    },
    async receive(id, digest, provider, outcome) {
      const [row] = await sql`select gymos.receive_email(${id},${digest},${provider},${outcome}) as result`;
      return row?.result;
    },
  });
}

// A provisioned staging route must never accept work without its private configuration.
if (typeof Deno !== "undefined") {
  let handler: (req: Request) => Promise<Response>;
  try {
    handler = configuredHandler();
  } catch {
    handler = async () => new Response(null, {status: 503, headers: {"Cache-Control":"no-store"}});
  }
  Deno.serve(handler);
}
