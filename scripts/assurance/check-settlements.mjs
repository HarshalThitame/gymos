import assert from "node:assert/strict";
import { summarize } from "../staging/check-settlements.mjs";
const ledger=[{id:"pay_fixture",amount:100}];
const row={type:"payment",entity_id:"pay_fixture",settled:true,settlement_id:"set_fixture",currency:"INR",amount:100};
assert.equal(summarize(ledger,[row]).matched,1);
assert.equal(summarize(ledger,[{...row,entity_id:"pay_other"}]).absent,1);
for(const change of [{currency:"USD"},{amount:99},{settled:false},{settlement_id:null},{payment_id:"pay_other"}])
  assert.equal(summarize(ledger,[{...row,...change}]).conflicts,1);
for(const extra of [row,{type:"refund",payment_id:"pay_fixture"}])
  assert.equal(summarize(ledger,[row,extra]).matched,0);
