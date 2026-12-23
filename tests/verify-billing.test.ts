import { expect, it, vi } from "vitest";
import { billing, settlement, testReader } from "../supabase/functions/verify-billing/check";
const row={intent:crypto.randomUUID(),ref:"sub_1",plan:"plan_1",state:"running",amount:100,
  invoice:"inv_1",payment:"pay_1",start:100,end:200,consistent:true};
const sub={id:row.ref,plan_id:row.plan,notes:{intent:row.intent},paid_count:1,status:"pending"};
const invoice={id:row.invoice,payment_id:row.payment,subscription_id:row.ref,amount:100,
  amount_paid:100,status:"paid",currency:"INR",billing_start:100,billing_end:200};
const payment={id:row.payment,invoice_id:row.invoice,amount:100,status:"captured",currency:"INR",captured:true,amount_refunded:0};
const entry={type:"payment",entity_id:row.payment,amount:100,currency:"INR",settled:true,settlement_id:"set_1"};
it("checks the existing paid period independently from future mandate state",async()=>{
  const run=(s=sub,i=invoice,p=payment)=>billing([row],vi.fn().mockResolvedValueOnce(s).mockResolvedValueOnce(i).mockResolvedValueOnce(p));
  expect(await run()).toBe(0);
  expect(await run({...sub,paid_count:2})).toBe(1);
  expect(await run({...sub,notes:{intent:crypto.randomUUID()}})).toBe(1);
  expect(await run(sub,{...invoice,billing_end:201})).toBe(1);
  expect(await run(sub,invoice,{...payment,amount_refunded:1})).toBe(1);
  expect(await run(sub,invoice,{...payment,amount:99})).toBe(1);
});
it("only accepts GET requests for approved Test resources",async()=>{
  const request=vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
  expect(()=>testReader("rzp_live_fixture","fixture",request)).toThrow();
  const get=testReader("rzp_test_fixture","fixture",request);
  for (const path of ["payments/pay_1/capture","subscriptions/sub_1/cancel","https://example.org","payments/../refunds"])
    await expect(get(path)).rejects.toThrow();
  await get("payments/pay_1");
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith("https://api.razorpay.com/v1/payments/pay_1",expect.objectContaining({method:"GET",redirect:"error"}));
});
it("scans subsequent report months and fails closed on missing, duplicate or reversed payments",async()=>{
  const run=(items:unknown[])=>settlement([row],["2026-12","2027-01"],
    vi.fn().mockResolvedValueOnce({items:[]}).mockResolvedValueOnce({items}));
  expect(await run([entry])).toBe(0);
  expect(await run([])).toBe(1);
  expect(await run([entry,entry])).toBe(1);
  expect(await run([{...entry,settled:false}])).toBe(1);
  expect(await run([{...entry,amount:99}])).toBe(1);
  expect(await run([entry,{...entry,type:"refund",payment_id:row.payment}])).toBe(1);
  await expect(settlement([row],["2026-12"],async()=>({}))).rejects.toThrow();
});

it("reads every settlement page, ignores unrelated fixtures and flags known reversals",async()=>{
  const other={...entry,entity_id:"pay_other"};
  const get=vi.fn().mockResolvedValueOnce({items:Array(100).fill(other)}).mockResolvedValueOnce({items:[entry]});
  expect(await settlement([row],["2026-12"],get)).toBe(0);
  expect(get).toHaveBeenLastCalledWith("settlements/recon/combined?year=2026&month=12&count=100&skip=100");
  expect(await settlement([{...row,consistent:false}],["2026-12"],async()=>({items:[entry]}))).toBe(1);
});
it("does not claim a successful comparison for an unavailable page or empty ledger", async()=>{
  const get=vi.fn().mockResolvedValueOnce({items:[entry]}).mockRejectedValueOnce(Error());
  await expect(settlement([row],["2026-12","2027-01"],get)).rejects.toThrow();
  await expect(settlement([],["2026-12"],get)).rejects.toThrow();
  await expect(billing([{...row,ref:"sub_a/charge"}],get)).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(2);
});
