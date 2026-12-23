import { mailTls } from "../_shared/mail-tls.ts";
import postgres from "postgres";
import { runMail, schedulerConfig, schedulerHandler } from "./handler.ts";

declare const Deno: {
  env: { get(key:string):string|undefined };
  serve(handler:(req:Request)=>Promise<Response>):void;
};

function configuredHandler() {
  const keys = [
    "APP_ENV","STAGING_SUPABASE_REF","SUPABASE_URL","GYMOS_MAIL_URL","GYMOS_MAIL_FROM",
    "GYMOS_MAIL_RECIPIENTS","GYMOS_ENABLE_RENEWALS","GYMOS_RECEIPTS_VERIFIED","GYMOS_STAGING_RESEND_KEY",
  ];
  const {env,db} = schedulerConfig(Object.fromEntries(keys.map(k => [k,Deno.env.get(k)])));
  const sql = postgres(db.href,{
    ssl: mailTls, max:1, prepare:false, connect_timeout:5, idle_timeout:10, onnotice:()=>{},
  });
  return schedulerHandler(Deno.env.get("GYMOS_SCHEDULER_SECRET") ?? "", async nonce => {
    const [row] = await sql`select gymos.consume_mail_tick(${nonce}) as valid`;
    return row?.valid === true;
  }, () => runMail(sql,env,fetch));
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
