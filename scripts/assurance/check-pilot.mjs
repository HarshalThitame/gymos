import assert from "node:assert/strict";
import { verifyPilot } from "../staging/check-pilot.mjs";
const first={event:"subscription.charged",paid:1,captured:"1",amount:100,currency:"INR",
  payment:"pay_first",invoice:"inv_first",start:Date.parse("2026-12-22T08:41:59Z")/1000,
  end:Date.parse("2026-12-28T18:30:00Z")/1000};
const second={...first,paid:2,payment:"pay_second",invoice:"inv_second",start:first.end,end:first.end+604800};
assert.equal(verifyPilot([first,first]).contiguous,false);
assert.equal(verifyPilot([second,first,second]).contiguous,true);
assert.equal(verifyPilot([first,{...second,event:"subscription.activated"}]).contiguous,false);
assert.throws(()=>verifyPilot([second]));
for(const change of [{captured:"0"},{amount:101},{currency:"USD"},{payment:first.payment},
  {invoice:first.invoice},{start:first.end+1},{end:second.end-1},{paid:3}])
  assert.throws(()=>verifyPilot([first,{...second,...change}]));
