// Separate Node 24 worker. Never import into browser or Next routes.
import postgres from "postgres";
import { z } from "zod";
const letter = z.strictObject({
  email: z.email(),
  gym: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[^\r\n]+$/),
  last: z.iso.date(),
  days: z.union([z.literal(1), z.literal(7)]),
});
export function mailDatabaseAllowed(db: URL, ref: string) {
  if (!/^[a-z0-9]{20}$/.test(ref) || !["postgres:", "postgresql:"].includes(db.protocol) ||
      db.pathname !== "/postgres" || !db.password || db.search || db.hash) return false;
  if (db.hostname === "db." + ref + ".supabase.co")
    return db.username === "gymos_mail" && ["", "5432"].includes(db.port);
  return /^[a-z0-9-]+[.]pooler[.]supabase[.]com$/.test(db.hostname) &&
    ["5432", "6543"].includes(db.port) && db.username === "gymos_mail." + ref;
}

type Provider = { key: string; from: string; request: typeof fetch; recipients?: ReadonlySet<string> };
const endpoint = "https://api.resend.com/emails";
const uncertain = { state: "uncertain", id: null };
export async function deliver(
  job: string,
  payload: unknown,
  provider: Provider,
) {
  const parsed = letter.safeParse(payload);
  if (!parsed.success) return { state: "failed", id: null };
  const { email, gym, last, days } = parsed.data;
  if (provider.recipients && !provider.recipients.has(email.toLowerCase()))
    return { state: "failed", id: null };
  try {
    const response = await provider.request(endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: "Bearer " + provider.key,
        "Content-Type": "application/json",
        "Idempotency-Key": "renewal/" + job,
      },
      body: JSON.stringify({
        from: provider.from,
        to: [email],
        subject: "Membership renewal reminder",
        text: [
          gym,
          "Your membership expires in " +
            days +
            (days === 1 ? " day." : " days."),
          "Last valid date: " + last + ".",
          "Contact reception to renew. To stop renewal emails, open Preferences in your gym member app.",
        ].join("\n\n"),
      }),
    });
    if (response.status === 429) return { state: "retry", id: null };
    if (!response.ok)
      return [400, 401, 403, 404, 422].includes(response.status)
        ? { state: "failed", id: null }
        : uncertain;
    const parsedId = z
      .object({ id: z.uuid() })
      .safeParse(await response.json());
    return parsedId.success
      ? { state: "accepted", id: parsedId.data.id }
      : uncertain;
  } catch {
    return uncertain;
  }
}

export async function poll(sql: postgres.Sql, provider: Provider) {
  const [row] = await sql`select gymos.delivery_poll() as id`;
  if (!row?.id) return false;
  const id = z.uuid().parse(row.id);
  try {
    const response = await provider.request(endpoint + "/" + id, {
      headers: { Authorization: "Bearer " + provider.key },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error("Status unavailable");
    const { last_event } = z
      .object({ id: z.literal(id), last_event: z.string() })
      .parse(await response.json());
    const state = ["bounced", "complained", "suppressed"].includes(last_event)
      ? "bounced"
      : ["delivered", "opened", "clicked"].includes(last_event)
        ? "delivered"
        : last_event === "failed"
          ? "failed"
          : null;
    if (state) await sql`select gymos.delivery_result(${id},${state})`;
    return true;
  } catch {
    throw Error("Delivery status check failed");
  }
}

export async function dispatch(sql: postgres.Sql, provider: Provider) {
  const [row] = await sql`select gymos.claim_renewal() as id`;
  if (!row?.id) return false;
  const id = z.uuid().parse(row.id);
  await sql.begin(async (tx) => {
    await tx`set local lock_timeout='3s'`;
    const [job] = await tx`select gymos.prepare_renewal(${id}) as letter`;
    if (!job?.letter) return;
    const { state, id: providerId } = await deliver(id, job.letter, provider);
    await tx`select gymos.finish_renewal(${id},${state},${providerId})`;
  });
  return true;
}

async function run() {
  const env = z
    .object({
      APP_ENV: z.literal("staging"),
      GYMOS_MAIL_URL: z.url(),
      STAGING_SUPABASE_REF: z.string().regex(/^[a-z0-9]{20}$/),
      GYMOS_MAIL_RECIPIENTS: z.string().transform((value) => value.split(",").map((s) => s.trim().toLowerCase())).pipe(z.array(z.email()).min(1).max(20)),
      RESEND_API_KEY: z.string().min(12),
      GYMOS_MAIL_FROM: z.email(),
      GYMOS_ENABLE_RENEWALS: z.literal("yes"),
    })
    .parse(process.env);
  const db = new URL(env.GYMOS_MAIL_URL);
  if (!mailDatabaseAllowed(db, env.STAGING_SUPABASE_REF)) throw Error();
  const sql = postgres(db.href, {
    max: 1,
    prepare: false,
    ssl: "verify-full",
    connect_timeout: 5,
    onnotice: () => {},
  });
  const provider = {
    key: env.RESEND_API_KEY,
    recipients: new Set(env.GYMOS_MAIL_RECIPIENTS),
    from: env.GYMOS_MAIL_FROM,
    request: fetch,
  };
  try {
    for (let n = 0; n < 20 && (await poll(sql, provider)); n++)
      await new Promise((resolve) => setTimeout(resolve, 600));
    await sql`select gymos.queue_renewals()`;
    for (let n = 0; n < 20 && (await dispatch(sql, provider)); n++)
      await new Promise((resolve) => setTimeout(resolve, 600));
  } finally {
    await sql.end();
  }
}
if (import.meta.main)
  run().catch(() => {
    console.error("Renewal worker stopped. Inspect restricted queue state.");
    process.exitCode = 1;
  });
