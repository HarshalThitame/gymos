// Read only the isolated pilot's signed webhook receipts.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { parseEnv } from "node:util";
import process from "node:process";

export function verifyPilot(receipts) {
  const charges = new Map();
  for (const r of receipts) {
    if (r.event !== "subscription.charged") continue;
    if (![1,2].includes(r.paid) || r.amount !== 100 || r.currency !== "INR" ||
        ![true,1,"1"].includes(r.captured) || !/^pay_[a-zA-Z0-9]+$/.test(r.payment) ||
        !/^inv_[a-zA-Z0-9]+$/.test(r.invoice) || !Number.isSafeInteger(r.start) ||
        !Number.isSafeInteger(r.end) || r.start <= 0 || r.end <= r.start) throw Error();
    const prior = charges.get(r.paid);
    if (prior && ["payment","invoice","start","end"].some(k=>prior[k]!==r[k])) throw Error();
    charges.set(r.paid,r);
  }
  const first=charges.get(1), second=charges.get(2);
  if (!first || first.start!==Date.parse("2026-12-22T08:41:59Z")/1000 ||
      first.end!==Date.parse("2026-12-28T18:30:00Z")/1000) throw Error();
  if (second && (second.start!==first.end || second.payment===first.payment ||
      second.invoice===first.invoice || second.end-second.start!==7*86400)) throw Error();
  return {verifiedChargedReceipts:charges.size, contiguous:Boolean(second),
    failedEvents:receipts.filter(r=>["subscription.halted","subscription.pending","subscription.cancelled"].includes(r.event)).length};
}

async function readPilot() {
  const cwd=join(import.meta.dirname,"../../pilot/razorpay");
  const project=JSON.parse(readFileSync(join(cwd,".vercel/project.json"),"utf8"));
  if(project.projectName!=="gymos-live-pilot" || project.projectId!=="prj_0n6D6eA10Tl1bsR010TbrzmDs8ma") throw Error();
  const dir=mkdtempSync(join(tmpdir(),"gymos-pilot-read-"));
  let token;
  try {
    const file=join(dir,"pilot.env");
    execFileSync("vercel",["env","pull",file,"--environment=production","--yes"],{cwd,stdio:"ignore",timeout:30000});
    token=parseEnv(readFileSync(file,"utf8")).BLOB_READ_WRITE_TOKEN;
    if(!token) throw Error();
  } finally { rmSync(dir,{recursive:true,force:true}); }
  const {list,get}=createRequire(join(cwd,"package.json"))("@vercel/blob");
  const page=await list({prefix:"receipts/",limit:100,token});
  if(page.hasMore) throw Error();
  const receipts=[];
  for(const {pathname} of page.blobs) {
    if(pathname.startsWith("receipts/pilot-check")) continue;
    if(!/^receipts\/[\w-]{1,128}\/[0-9a-f]{64}\.json$/.test(pathname)) throw Error();
    const response=await get(pathname,{access:"private",token});
    if(!response?.stream) throw Error();
    receipts.push(await new globalThis.Response(response.stream).json());
  }
  const result=verifyPilot(receipts);
  process.stdout.write(JSON.stringify(result)+"\n");
  if(!result.contiguous || result.failedEvents) process.exitCode=2;
}
if(import.meta.main) readPilot().catch(()=>{
  process.stderr.write("Pilot receipt evidence incomplete or inconsistent. No changes made.\n");
  process.exitCode=1;
});
