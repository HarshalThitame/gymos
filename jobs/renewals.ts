import { mailTls } from "../supabase/functions/_shared/mail-tls.ts";
import postgres from "postgres";
import { runMail, schedulerConfig } from "../supabase/functions/mail-scheduler/handler.ts";
export * from "../supabase/functions/_shared/renewals.ts";

async function run() {
  const { env, db } = schedulerConfig(process.env);
  const sql = postgres(db.href, {
    max: 1,
    prepare: false,
    ssl: mailTls,
    connect_timeout: 5,
    onnotice: () => {},
  });
  try {
    await runMail(sql, env, fetch);
  } finally {
    await sql.end();
  }
}
if (import.meta.main)
  run().catch(() => {
    console.error("Renewal worker stopped. Inspect restricted queue state.");
    process.exitCode = 1;
  });
