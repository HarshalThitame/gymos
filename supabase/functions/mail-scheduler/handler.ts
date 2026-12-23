import { signedTick } from "../_shared/signed-tick.ts";
import type postgres from "postgres";
import { dispatch, stagingMailConfig } from "../_shared/renewals.ts";
import { dispatchEmail } from "../_shared/email-outbox.ts";

export function schedulerHandler(secret: string, consume: (nonce: string) => Promise<boolean>, run: () => Promise<boolean>) {
  return signedTick("mail",secret,consume,run);
}

export function schedulerConfig(input: Record<string,string|undefined>) {
  const config = stagingMailConfig(input);
  if (input.SUPABASE_URL !== "https://" + config.env.STAGING_SUPABASE_REF + ".supabase.co" ||
      input.GYMOS_RECEIPTS_VERIFIED !== "yes")
    throw Error("Scheduler prerequisites incomplete");
  return config;
}

export async function drain(
  operations: () => Promise<boolean>, reminders: () => Promise<boolean>,
  pause: () => Promise<void>, now = Date.now,
) {
  const until = now() + 35000;
  let count = 0;
  while (count < 20 && now() < until) {
    const first = count % 2 === 0 ? operations : reminders;
    const second = first === operations ? reminders : operations;
    if (!(await first()) && !(await second())) break;
    count++;
    await pause();
  }
  return count;
}

export async function runMail(
  sql: postgres.Sql, env: ReturnType<typeof schedulerConfig>["env"], request: typeof fetch,
) {
  const [row] = await sql`select gymos.mail_begin() as ticket`;
  if (!row) throw Error("Missing scheduler lease");
  if (row.ticket === null) return false;
  const recipients = new Set(env.GYMOS_MAIL_RECIPIENTS);
  const provider = { from:env.GYMOS_MAIL_FROM,key:env.GYMOS_STAGING_RESEND_KEY,recipients,request };
  let complete = false;
  try {
    await sql`select gymos.queue_renewals(),gymos.queue_scheduled_email()`;
    await drain(
      () => dispatchEmail(sql,recipients,({sender,...message},key,signal) =>
        request("https://api.resend.com/emails",{
          method:"POST",redirect:"error",signal,
          headers:{"Content-Type":"application/json",Authorization:"Bearer "+provider.key,"Idempotency-Key":key},
          body:JSON.stringify({...message,from:sender+" <"+provider.from+">"}),
        })),
      () => dispatch(sql,provider),
      () => new Promise(resolve => setTimeout(resolve,600)),
    );
    complete = true;
    return true;
  } finally {
    await sql`select gymos.mail_end(${row.ticket},${complete})`;
  }
}
