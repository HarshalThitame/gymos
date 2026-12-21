// Local integration only. Inject transport to prevent external mail.
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import postgres from "postgres";
import { dispatch, poll } from "../jobs/renewals.ts";
const [dsn, gym, email] = JSON.parse(readFileSync(0, "utf8"));
if (
  new globalThis.URL(dsn).host !== "127.0.0.1:55322" ||
  !email.endsWith("@example.invalid")
)
  throw Error("Local only");
const url = new globalThis.URL(dsn);
url.username = "supabase_admin";
const sql = postgres(url.href, { max: 1, prepare: false });
const mock = (request) => ({
  request,
  key: "fixture",
  from: "desk@example.invalid",
});
const response = (data, status = 200) =>
  globalThis.Response.json(data, { status });
try {
  const [foreign] =
    await sql`select count(*) as n from gymos.notification_jobs where tenant_id<>${gym}`;
  assert.equal(Number(foreign.n), 0);
  await sql`set role gymos_mail`;
  const id = randomUUID();
  let key;
  await dispatch(
    sql,
    mock(async (_, init) => {
      key = init.headers["Idempotency-Key"];
      return response({}, 429);
    }),
  );
  assert.ok(key);
  await sql`reset role`;
  const [retry] =
    await sql`update gymos.notification_jobs set run_at=now() where tenant_id=${gym} and attempt=1 and state='queued' and run_at>now() returning id`;
  assert.ok(retry);
  await sql`set role gymos_mail`;
  let received;
  await dispatch(
    sql,
    mock(async (url, init) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(init.headers["Idempotency-Key"], key);
      const letter = JSON.parse(init.body);
      assert.deepEqual(letter.to, [email]);
      assert.match(letter.text, /7 days/);
      const sink = await globalThis.fetch(
        "http://127.0.0.1:55324/api/v1/send",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            From: { Email: letter.from },
            To: [{ Email: email }],
            Subject: letter.subject,
            Text: letter.text,
          }),
        },
      );
      assert.ok(sink.ok);
      received = true;
      return response({ id });
    }),
  );
  assert.ok(received);
  const messages = await (
    await globalThis.fetch("http://127.0.0.1:55324/api/v1/messages")
  ).json();
  assert.equal(
    messages.messages.filter(
      (m) =>
        m.Subject === "Membership renewal reminder" &&
        m.To.some((t) => t.Address === email),
    ).length,
    1,
  );
  await sql`reset role`;
  await sql`update gymos.notification_jobs set run_at=now() where provider_id=${id}`;
  await sql`set role gymos_mail`;
  assert.ok(
    await poll(
      sql,
      mock(async () => response({ id, last_event: "bounced" })),
    ),
  );
} finally {
  await sql.end();
}
