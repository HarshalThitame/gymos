// Low-volume read-only probe. Use node --env-file=.env.gymos-pool.local.
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";
import { performance } from "node:perf_hooks";
import postgres from "postgres";
import { mailTls } from "../../supabase/functions/_shared/mail-tls.ts";

const url = new URL(process.env.GYMOS_RUNTIME_URL);
if (url.username !== "gymos_runtime.rvgwcajtzkzjhgdzggum" ||
    url.hostname !== "aws-0-ap-northeast-2.pooler.supabase.com" ||
    url.port !== "6543" || url.search || url.pathname !== "/postgres")
  throw Error("Unexpected target");
const db = postgres(url.href, { ssl: mailTls, max: 2, prepare: false, connect_timeout: 6 });
try {
  const durations = [];
  async function read() {
    const start = performance.now();
    const [row] = await db.begin("read only", async tx => {
      await tx`set local statement_timeout='3s'`;
      return tx`select current_user='gymos_runtime' and gymos.actor() is null
        and gymos.scope() is null and not exists(select 1 from gymos.members)
        and not exists(select 1 from gymos.branches) as isolated`;
    });
    if (!row.isolated) throw Error("scope");
    durations.push(performance.now() - start);
  }
  await read();
  for (let i=0; i<10; i++) await Promise.all([read(), read()]);
  const sorted = durations.slice(1).sort((a,b) => a-b);
  console.log(new Date().toISOString(), "21 read-only staging probes, 2 connections, no unscoped rows",
    "cold ms", Math.ceil(durations[0]), "subsequent p95 ms", Math.ceil(sorted[18]));
} catch (error) {
  console.error("Staging check failed", error.code ?? "scope");
  process.exitCode = 1;
} finally {
  await db.end();
}
