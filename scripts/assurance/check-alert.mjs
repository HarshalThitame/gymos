// Only bind to loopback. Trust a disposable test CA in the child process alone.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { alertOperator } from "../../jobs/automation.ts";

if (!process.env.GYMOS_LOOPBACK_FIXTURE) {
  const dir = mkdtempSync(join(tmpdir(), "gymos-alert-"));
  try {
    execFileSync("openssl", [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
      "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1",
      "-keyout", "key.pem", "-out", "cert.pem",
    ], { cwd: dir, stdio: "ignore" });
    execFileSync(process.execPath, [fileURLToPath(import.meta.url)], {
      env: { GYMOS_LOOPBACK_FIXTURE: dir, NODE_EXTRA_CA_CERTS: join(dir, "cert.pem") },
      stdio: "inherit",
    });
  } finally {
    rmSync(dir, { recursive: true });
  }
} else {
  const pem = file => readFileSync(join(process.env.GYMOS_LOOPBACK_FIXTURE, file));
  const received = [];
  const server = createServer({ key: pem("key.pem"), cert: pem("cert.pem") }, async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    received.push([req.method, req.headers["idempotency-key"], JSON.parse(data)]);
    res.writeHead(received.length === 1 || received.length === 3 ? 503 : 204).end();
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const url = "https://127.0.0.1:" + server.address().port + "/alerts";
    const open = { incident: "42", event: "open" };
    const recovered = { ...open, event: "recovered" };
    await assert.rejects(alertOperator(open, url), /Alert failed/);
    assert.deepEqual(await alertOperator(open, url), open);
    await assert.rejects(alertOperator(recovered, url), /Alert failed/);
    assert.deepEqual(await alertOperator(recovered, url), recovered);
    assert.deepEqual(received, [
      ["POST", "gymos-staging-42-open", open],
      ["POST", "gymos-staging-42-open", open],
      ["POST", "gymos-staging-42-recovered", recovered],
      ["POST", "gymos-staging-42-recovered", recovered],
    ]);
    process.stdout.write("Loopback HTTPS outage, retry and recovery passed\n");
  } finally {
    server.close();
  }
}
