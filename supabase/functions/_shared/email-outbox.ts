// Shared worker primitive. Transport is injected by the authenticated scheduler.
import { events, renderEmail } from "./email-template.ts";
import type postgres from "postgres";
import { z } from "zod";

const claim = z.strictObject({ id: z.uuid(), lease: z.uuid() });
const envelope = z.strictObject({
  email: z.email(),
  tenant: z.uuid(),
  branch: z.uuid().nullable(),
  event: z.enum(events),
  source: z.uuid(),
  revision: z.number().int().positive(),
}).refine(row => (row.event.startsWith("ticket_") || row.event === "trial") === (row.branch === null));

type Transport = (
  message: z.infer<typeof envelope>,
  idempotencyKey: string,
  signal: AbortSignal,
) => Promise<Response>;

export async function attemptEmail(
  job: string, payload: unknown, recipients: ReadonlySet<string>, send: Transport,
) {
  const parsed = envelope.safeParse(payload);
  if (!z.uuid().safeParse(job).success || !parsed.success ||
      !recipients.has(parsed.data.email.toLowerCase()))
    return { state: "cancelled", provider: null };
  try {
    const response = await send(parsed.data, "gymos/email/" + job, AbortSignal.timeout(5000));
    if (response.status === 429) return { state: "retry", provider: null };
    if ([400, 401, 403, 404, 422].includes(response.status))
      return { state: "failed", provider: null };
    if (response.ok) {
      const receipt = z.object({ id: z.uuid() }).safeParse(await response.json());
      if (receipt.success) return { state: "accepted", provider: receipt.data.id };
    }
  } catch {
    // The provider may have accepted the request before the connection failed.
  }
  return { state: "uncertain", provider: null };
}

type RenderedTransport = (
  message: Awaited<ReturnType<typeof renderEmail>> & { to: string[] },
  idempotencyKey: string, signal: AbortSignal,
) => Promise<Response>;

export async function dispatchEmail(
  sql: postgres.Sql, recipients: ReadonlySet<string>, send: RenderedTransport,
) {
  if (!recipients.size) throw Error("Missing approved staging recipients");
  const [row] = await sql`select gymos.email_claim() as job`;
  if (!row) throw Error("Missing email claim result");
  if (row.job === null) return false;
  const { id, lease } = claim.parse(row.job);
  // Commit the claim first. If this transaction aborts, lease expiry quarantines it.
  await sql.begin(async tx => {
    await tx`set local lock_timeout='3s'`;
    const [prepared] = await tx`select gymos.email_prepare(${id},${lease}) as payload`;
    if (!prepared) throw Error("Missing email preparation result");
    if (prepared.payload === null) return;
    const [record] = await tx`select gymos.email_brand(${id},${lease}) as brand`;
    let rendered: Awaited<ReturnType<typeof renderEmail>>;
    try {
      rendered = await renderEmail(envelope.parse(prepared.payload).event, record?.brand);
    } catch {
      // No provider request was made. Do not classify invalid content as a lost response.
      await tx`select gymos.email_finish(${id},${lease},'failed',null)`;
      return;
    }
    const { state, provider } = await attemptEmail(id, prepared.payload, recipients,
      (message, key, signal) => send({ ...rendered, to: [message.email] }, key, signal));
    await tx`select gymos.email_finish(${id},${lease},${state},${provider})`;
  });
  return true;
}
