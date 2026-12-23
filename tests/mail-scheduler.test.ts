import { signedTick } from "../supabase/functions/_shared/signed-tick";
import { createHmac } from "node:crypto";
import { expect, it, vi } from "vitest";
import { drain, runMail, schedulerConfig, schedulerHandler } from "../supabase/functions/mail-scheduler/handler";

const secret = "s".repeat(48);
const ref = "a".repeat(20);
const env = {
  APP_ENV:"staging", STAGING_SUPABASE_REF:ref, SUPABASE_URL:"https://"+ref+".supabase.co",
  GYMOS_MAIL_URL:"postgres://gymos_mail:fixture@db."+ref+".supabase.co/postgres",
  GYMOS_MAIL_FROM:"notifications@gymos.harshalcreative.site",
  GYMOS_MAIL_RECIPIENTS:"pilot@example.org",GYMOS_STAGING_RESEND_KEY:"re_"+"fixture".repeat(3),
  GYMOS_ENABLE_RENEWALS:"yes",GYMOS_RECEIPTS_VERIFIED:"yes",
};
function post(key: string, nonce = crypto.randomUUID()) {
  const signature=createHmac("sha256",key).update("gymos:mail-tick:"+nonce).digest("hex");
  return new Request("https://example.invalid",{method:"POST",headers:{"x-gymos-scheduler":signature,"x-gymos-nonce":nonce}});
}
it("authenticates before work and distinguishes overlap from failure", async () => {
  const run=vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockRejectedValueOnce(Error());
  const handler = schedulerHandler(secret,async()=>true,run);
  expect((await handler(post("x".repeat(48)))).status).toBe(401);
  expect((await handler(new Request("https://example.invalid"))).status).toBe(405);
  expect(run).not.toHaveBeenCalled();
  for(const status of [202,204,503]) expect((await handler(post(secret))).status).toBe(status);
  expect(()=>schedulerHandler("",async()=>true,run)).toThrow();
});
it.each(["GYMOS_ENABLE_RENEWALS","GYMOS_RECEIPTS_VERIFIED","SUPABASE_URL","GYMOS_STAGING_RESEND_KEY"])(
  "blocks incomplete setup %s",field=>expect(()=>schedulerConfig({...env,[field]:""})).toThrow());
it("alternates queues and bounds a continuously busy run", async () => {
  const ops=vi.fn(async()=>true), reminders=vi.fn(async()=>true);
  expect(await drain(ops,reminders,async()=>{})).toBe(20);
  expect(ops).toHaveBeenCalledTimes(10);
  expect(reminders).toHaveBeenCalledTimes(10);
});
it("drains remaining jobs after missed ticks within the run deadline",async()=>{
  let now=0;
  const ops=vi.fn(async()=>true);
  expect(await drain(ops,async()=>false,async()=>{now+=10000;},()=>now)).toBe(4);
});
it("releases a lease without marking success after a database failure",async()=>{
  const ticket=crypto.randomUUID();
  const sql=vi.fn().mockResolvedValueOnce([{ticket}]).mockRejectedValueOnce(Error("queue unavailable")).mockResolvedValueOnce([]);
  await expect(runMail(sql as unknown as Parameters<typeof runMail>[0],schedulerConfig(env).env,vi.fn())).rejects.toThrow();
  expect(sql.mock.calls.at(-1)?.slice(1)).toEqual([ticket,false]);
});
it("sends one scoped transactional job via injected transport and records acceptance",async()=>{
  const ticket=crypto.randomUUID(),id=crypto.randomUUID(),lease=crypto.randomUUID();
  const tx=vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{payload:{
    email:"pilot@example.org",event:"dues",branch:crypto.randomUUID(),tenant:crypto.randomUUID(),
    source:crypto.randomUUID(),revision:9000,
  }}]).mockResolvedValueOnce([{brand:{gym:"Summit",paise:"5050",date:"2027-01-01"}}]).mockResolvedValueOnce([]);
  const sql=Object.assign(vi.fn().mockResolvedValueOnce([{ticket}]).mockResolvedValueOnce([])
    .mockResolvedValueOnce([{job:{id,lease}}]).mockResolvedValueOnce([{id:null}])
    .mockResolvedValueOnce([{job:null}]).mockResolvedValueOnce([]),{
    begin:(fn:(t:typeof tx)=>Promise<void>)=>fn(tx),
  });
  const provider=crypto.randomUUID();
  const request=vi.fn(async (_url:string, options: RequestInit)=> {
    expect(JSON.parse(String(options.body)).to).toEqual(["pilot@example.org"]);
    expect(new Headers(options.headers).get("Idempotency-Key")).toBe("gymos/email/"+id);
    return Response.json({id:provider});
  });
  await runMail(sql as unknown as Parameters<typeof runMail>[0],schedulerConfig(env).env,request as unknown as typeof fetch);
  expect(request).toHaveBeenCalledTimes(1);
  expect(tx.mock.calls.at(-1)?.slice(1)).toEqual([id,lease,"accepted",provider]);
  expect(sql.mock.calls.at(-1)?.slice(1)).toEqual([ticket,true]);
});

it("does not enqueue or send during a competing run",async()=>{
  const sql=vi.fn().mockResolvedValueOnce([{ticket:null}]);
  const request=vi.fn();
  expect(await runMail(sql as unknown as Parameters<typeof runMail>[0],schedulerConfig(env).env,request)).toBe(false);
  expect(sql).toHaveBeenCalledTimes(1);
  expect(request).not.toHaveBeenCalled();
});

it("rejects raw credentials and replayed nonces before dispatch",async()=>{
  const consume=vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  const run=vi.fn().mockResolvedValue(true);
  const handler=schedulerHandler(secret,consume,run);
  const req=post(secret);
  const raw=post(secret);
  raw.headers.set("x-gymos-scheduler",secret);
  expect((await handler(raw)).status).toBe(401);
  expect(consume).not.toHaveBeenCalled();
  expect((await handler(req)).status).toBe(204);
  expect((await handler(req)).status).toBe(401);
  expect(run).toHaveBeenCalledTimes(1);
});

it("rejects mail credentials on the monitor and consumes one authorized wake", async () => {
  const nonce = crypto.randomUUID();
  const used = new Set<string>();
  const run = vi.fn(async () => true);
  const handler = signedTick("monitor", secret, async n => {
    if (used.has(n)) return false;
    used.add(n);
    return true;
  }, run);
  expect((await handler(post(secret, nonce))).status).toBe(401);
  const request = post(secret, nonce);
  request.headers.set("x-gymos-scheduler", createHmac("sha256", secret).update("gymos:monitor-tick:"+nonce).digest("hex"));
  expect((await handler(request)).status).toBe(204);
  expect((await handler(request)).status).toBe(401);
  expect(run).toHaveBeenCalledTimes(1);
});

it("isolates the billing verification signature from mail and monitor",async()=>{
  const nonce=crypto.randomUUID();
  const take=vi.fn(async()=>true);
  const handler=signedTick("verify",secret,take,async()=>true);
  const req=post(secret,nonce);
  for(const scope of ["mail","monitor","verify"]){
    req.headers.set("x-gymos-scheduler",createHmac("sha256",secret).update("gymos:"+scope+"-tick:"+nonce).digest("hex"));
    expect((await handler(req)).status).toBe(scope==="verify"?204:401);
  }
  expect(take).toHaveBeenCalledTimes(1);
});
