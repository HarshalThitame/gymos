import { z } from "zod";

const id = (prefix: string) => z.string().regex(new RegExp("^"+prefix+"_[a-zA-Z0-9]{1,64}$"));
const amount = z.number().int().positive();
const snapshot = z.array(z.object({
  intent:z.uuid(), ref:id("sub").nullable(), plan:id("plan"), state:z.string(),
  amount, invoice:id("inv").nullable(), payment:id("pay").nullable(),
  start:amount.nullable(), end:amount.nullable(), consistent:z.boolean(),
})).min(1).max(100);
type Get = (path:string)=>Promise<unknown>;

export function testReader(key:string, secret:string, request = fetch): Get {
  if (!/^rzp_test_[a-zA-Z0-9]+$/.test(key) || !secret) throw Error();
  const auth = "Basic "+btoa(key+":"+secret);
  const deadline = Date.now()+35000;
  return async path=>{
    if (!/^(?:(?:subscriptions\/sub|invoices\/inv|payments\/pay)_[a-zA-Z0-9]+|settlements\/recon\/combined\?year=\d{4}&month=\d{1,2}&count=100&skip=\d+)$/.test(path))
      throw Error();
    const remaining = deadline-Date.now();
    if (remaining<=0) throw Error();
    const response=await request("https://api.razorpay.com/v1/"+path,{
      method:"GET",redirect:"error",signal:AbortSignal.timeout(Math.min(remaining,8000)),
      headers:{Authorization:auth},
    });
    if (!response.ok) throw Error();
    return response.json();
  };
}

const sub = z.object({id:id("sub"), plan_id:id("plan"), notes:z.object({intent:z.uuid()}),
  paid_count:z.number().int().nonnegative(),status:z.string()});
const invoice = z.object({id:id("inv"),subscription_id:id("sub"),payment_id:id("pay"),
  status:z.string(),amount,amount_paid:amount,currency:z.string(),billing_start:amount,billing_end:amount});
const payment = z.object({id:id("pay"),invoice_id:id("inv"),status:z.string(),amount,
  currency:z.string(),captured:z.boolean(),amount_refunded:z.number().int().nonnegative()});

export async function billing(raw:unknown,get:Get) {
  const rows=snapshot.parse(raw);
  let issues=0;
  for (const intent of new Set(rows.map(r=>r.intent))) {
    const group=rows.filter(r=>r.intent===intent);
    const b=group[0]!;
    if (!b.ref) {issues++;continue;}
    const s=sub.parse(await get("subscriptions/"+b.ref));
    const ended=["cancelled","completed","expired"].includes(s.status);
    if (s.id!==b.ref || s.plan_id!==b.plan || s.notes.intent!==intent ||
        s.paid_count!==group.filter(r=>r.payment).length || ended!==(b.state==="ended")) issues++;
    for (const r of group) {
      if (!r.invoice && !r.payment && b.state!=="running") continue;
      if (!r.consistent || !r.invoice || !r.payment) {issues++;continue;}
      const i=invoice.parse(await get("invoices/"+r.invoice));
      const p=payment.parse(await get("payments/"+r.payment));
      if (i.id!==r.invoice || i.payment_id!==r.payment || i.subscription_id!==b.ref ||
        i.status!=="paid" || i.currency!=="INR" || i.amount!==b.amount || i.amount_paid!==b.amount ||
        i.billing_start!==r.start || i.billing_end!==r.end || i.billing_end<=i.billing_start ||
        p.id!==r.payment || p.invoice_id!==r.invoice || p.currency!=="INR" || p.amount!==b.amount ||
        !p.captured || p.status!=="captured" || p.amount_refunded!==0) issues++;
    }
  }
  return issues;
}

const report=z.object({items:z.array(z.object({
  type:z.string(),entity_id:z.string(),payment_id:z.string().nullish(),
  settled:z.boolean(),settlement_id:z.string().nullish(),amount:z.number().int(),currency:z.string(),
})).max(100)});

// Only reconcile the staging ledger. The Test account includes other fixtures.
// Any reversal requires separate review before a clean result is possible.
export async function settlement(raw:unknown, months:string[], get:Get) {
  const rows=snapshot.parse(raw);
  const expected=new Map(rows.filter(r=>r.payment).map(r=>[r.payment!,r]));
  if (!expected.size || !months.length || months.length>24) throw Error();
  const matched=new Set<string>(), conflicts=new Set<string>();
  for (const month of months) {
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) throw Error();
    for(let skip=0; ; skip+=100) {
      if (skip>=10000) throw Error();
      const {items}=report.parse(await get("settlements/recon/combined?year="+month.slice(0,4)+
        "&month="+Number(month.slice(5))+"&count=100&skip="+skip));
      for (const entry of items) {
        const key=entry.type==="payment"?entry.entity_id:entry.payment_id;
        if (!key) continue;
        const r=expected.get(key);
        if (!r) continue;
        if (!r.consistent || entry.type!=="payment" || !entry.settled || !entry.settlement_id ||
          entry.currency!=="INR" || entry.amount!==r.amount || matched.has(key) ||
          (entry.payment_id && entry.payment_id!==key)) conflicts.add(key);
        else matched.add(key);
      }
      if (items.length<100) break;
    }
  }
  for (const key of conflicts) matched.delete(key);
  return expected.size-matched.size + rows.filter(r=>!r.payment && (r.invoice || r.state==="running")).length;
}
