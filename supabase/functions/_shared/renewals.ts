// Shared server worker. Never import into browser or Next routes.
import { renderEmail } from "./email-template.ts";
import type postgres from "postgres";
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
  brand?: Record<string, unknown>,
) {
  const parsed = letter.safeParse(payload);
  if (!parsed.success) return { state: "failed", id: null };
  const { email, gym, last, days } = parsed.data;
  if (provider.recipients && !provider.recipients.has(email.toLowerCase()))
    return { state: "failed", id: null };
  try {
    const { sender, ...message } = await renderEmail("renewal", { ...brand, gym, date: last }, days);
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
        from: `${sender} <${provider.from}>`,
        to: [email],
        ...message,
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

export async function dispatch(sql: postgres.Sql, provider: Provider) {
  const [row] = await sql`select gymos.claim_renewal() as id`;
  if (!row?.id) return false;
  const id = z.uuid().parse(row.id);
  await sql.begin(async (tx) => {
    await tx`set local lock_timeout='3s'`;
    const [job] = await tx`select gymos.prepare_renewal(${id}) as letter`;
    if (!job?.letter) return;
    const [record] = await tx`select gymos.email_brand(${id},null) as brand`;
    if (!record?.brand) throw Error("Missing renewal brand");
    const { state, id: providerId } = await deliver(id, job.letter, provider, record.brand);
    await tx`select gymos.finish_renewal(${id},${state},${providerId})`;
  });
  return true;
}

// Keep provider credentials out of validation errors and unrelated runtimes.
export function stagingMailConfig(input: Record<string, string | undefined>) {
  const parsed = z.object({
    APP_ENV: z.literal("staging"),
    GYMOS_ENABLE_RENEWALS: z.literal("yes"),
    STAGING_SUPABASE_REF: z.string().regex(/^[a-z0-9]{20}$/),
    GYMOS_MAIL_URL: z.url(),
    GYMOS_MAIL_FROM: z.literal("notifications@gymos.harshalcreative.site"),
    GYMOS_MAIL_RECIPIENTS: z.string()
      .transform(value => value.split(",").map(s => s.trim().toLowerCase()))
      .pipe(z.array(z.email()).min(1).max(20)),
    GYMOS_STAGING_RESEND_KEY: z.string().regex(/^re_[A-Za-z0-9_-]{12,}$/),
  }).safeParse(input);
  if (!parsed.success || input.RESEND_API_KEY || Object.keys(input).some(
    key => input[key] && (/^NEXT_PUBLIC_.*(RESEND|MAIL_URL|MAIL_KEY)/i.test(key) ||
      /^(GYMOS_(LIVE|PROD|PRODUCTION)_RESEND_KEY|RAZORPAY_KEY_SECRET|SUPABASE_SERVICE_ROLE_KEY)$/.test(key))
  )) throw Error("Invalid isolated mail configuration");
  const env = parsed.data;
  const db = new URL(env.GYMOS_MAIL_URL);
  if (!mailDatabaseAllowed(db, env.STAGING_SUPABASE_REF))
    throw Error("Invalid staging mail database");
  return { env, db };
}
