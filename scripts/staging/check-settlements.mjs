// GET-only monthly evidence check. No ledger writes, webhook actions or heartbeat updates.
import { Buffer } from "node:buffer";
import { URL, URLSearchParams } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { z } from "zod";

const ref = "rvgwcajtzkzjhgdzggum";
const payment = z.object({
  id: z.string().regex(/^pay_[a-zA-Z0-9]+$/),
  amount: z.number().int().positive(), account: z.string().min(1),
});
function ledger() {
  const work = mkdtempSync(join(tmpdir(), "gymos-recon-"));
  try {
    mkdirSync(join(work, "supabase/.temp"), {recursive:true});
    writeFileSync(join(work, "supabase/.temp/project-ref"), ref);
    const query = `select p.id,p.amount,b.account from gymos.saas_payments p
      join gymos.saas_invoices i on i.id=p.invoice and i.tenant_id=p.tenant_id
      join gymos.billing_intents b on b.id=i.intent and b.tenant_id=i.tenant_id`;
    const result = execFileSync("node_modules/.bin/supabase",
      ["db","query","--workdir",work,"--linked",query],{stdio:["ignore","pipe","ignore"]});
    return z.array(payment).min(1).parse(JSON.parse(result).rows);
  } finally { rmSync(work,{recursive:true,force:true}); }
}

export function summarize(payments, entries) {
  const matched = new Set();
  const conflicts = new Set();
  const expected = new Map(payments.map(p => [p.id,p.amount]));
  for (const item of entries) {
    const id = item.type === "payment" ? item.entity_id : item.payment_id;
    if (!expected.has(id)) continue;
    if (item.type !== "payment" || item.settled !== true || !item.settlement_id ||
      item.currency !== "INR" || item.amount !== expected.get(id) || matched.has(id) ||
      (item.payment_id && item.payment_id !== id)) conflicts.add(id);
    else matched.add(id);
  }
  for (const id of conflicts) matched.delete(id);
  return { expected: expected.size, matched: matched.size, conflicts: conflicts.size,
    absent: expected.size-matched.size-conflicts.size, reportRows: entries.length };
}

async function check() {
  const env = process.env;
  const month = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/).parse(process.argv[2]);
  const key = z.string().regex(/^rzp_test_[A-Za-z0-9]+$/).parse(env.RAZORPAY_KEY_ID);
  const secret = z.string().min(1).parse(env.RAZORPAY_KEY_SECRET);
  const payments = ledger();
  if (payments.some(p=>p.account!==env.RAZORPAY_TEST_ACCOUNT)) throw Error();
  const rows = [];
  for (let skip=0; skip<10000; skip+=100) {
    const url = new URL("https://api.razorpay.com/v1/settlements/recon/combined");
    url.search = new URLSearchParams({year:month.slice(0,4),month:month.slice(5),count:"100",skip:String(skip)}).toString();
    const response = await globalThis.fetch(url,{method:"GET",redirect:"error",
      signal:globalThis.AbortSignal.timeout(15000),
      headers:{Authorization:"Basic "+Buffer.from(key+":"+secret).toString("base64")}});
    if (!response.ok) throw Error();
    const items = (await response.json()).items;
    if (!Array.isArray(items)) throw Error();
    rows.push(...items);
    if (items.length<100) {
      const summary = summarize(payments,rows);
      process.stdout.write(JSON.stringify({month,...summary})+"\n");
      if (summary.absent || summary.conflicts) process.exitCode=2;
      return;
    }
  }
  throw Error();
}
if (import.meta.main) check().catch(()=>{
  process.stderr.write("Staging settlement evidence unavailable. No changes made.\n");
  process.exitCode=1;
});
