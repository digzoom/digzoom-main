import test from "node:test";
import assert from "node:assert/strict";
import { enabled, processNotification, keyFor } from "../netlify/lib/paid-notification-worker.ts";
import { orderEmailAccessToken, validOrderEmailAccessToken, orderAccessToken, canUseOrderEmailAccess } from "../netlify/lib/shared-payment.ts";
const now = Date.parse("2026-12-27T01:00:00Z");
function fixture(patch = {}, orderPatch = {}) {
  const job = { order_id:"DZ-qa-only", recipient_role:"customer", customer_email:"buyer@example.invalid",
    checkout_session_id:"cs_test_fake", attempts:1, created_at:new Date(now-60000).toISOString(),
    lease_until:new Date(now+120000).toISOString(), lease_token:"fixture-lease", payload_hash:null, ...patch };
  const order = {id:job.order_id, status:"paid", paid_at:new Date(now-60000).toISOString(), payment_method:"stripe",
    customer_email:"buyer@example.invalid", payment_payload:{notification_outbox:"v1",checkout_session_id:"cs_test_fake",payment_status:"paid"},...orderPatch};
  let sends=[], results=[], pins=[];
  const deps={now:()=>now,readOrder:async()=>order,build:async()=>({from:"shop@example.invalid",to:[job.customer_email],subject:"test",html:"synthetic-not-a-link"}),
    pin:async(_,hash)=>{pins.push(hash);return true;},
    send:async(mail,key)=>{sends.push({mail,key});return {status:200,id:"fake-accepted"};},
    finish:async(_,result)=>{results.push(result);return true;}};
  return {job,order,deps,sends,results,pins};
}
test("new feature requires both independent switches", () => {
  assert.equal(enabled({}), false);
  assert.equal(enabled({DIGZOOM_ORDER_OUTBOX_ENABLED:"true"}),false);
  assert.equal(enabled({DIGZOOM_ORDER_OUTBOX_SEND_ENABLED:"true"}),false);
  assert.equal(enabled({DIGZOOM_ORDER_OUTBOX_ENABLED:"true",DIGZOOM_ORDER_OUTBOX_SEND_ENABLED:"true"}),true);
});
test("provider timeout then recovery reuses exact key and payload fingerprint",async()=>{
  const f=fixture(); f.deps.send=async(mail,key)=>{f.sends.push({mail,key});throw Error("ambiguous");};
  await processNotification(f.job,f.deps);assert.equal(f.results[0].state,"retry");
  const g=fixture({attempts:2,payload_hash:f.pins[0]});await processNotification(g.job,g.deps);
  assert.equal(g.results[0].state,"accepted");assert.deepEqual(g.sends[0],f.sends[0]);assert.equal(g.pins[0],f.pins[0]);
});
test("429 and 503 back off rather than falsely recording delivery",async()=>{
  for(const status of [429,503]){const f=fixture();f.deps.send=async()=>({status});await processNotification(f.job,f.deps);
  assert.equal(f.results[0].state,"retry");assert.ok(Date.parse(f.results[0].next_attempt_at)>now);}
});
test("200 without provider reference remains ambiguous",async()=>{
  const f=fixture();f.deps.send=async()=>({status:200});await processNotification(f.job,f.deps);assert.equal(f.results[0].state,"retry");
});
test("fourth failed attempt and permanent rejection stop safely",async()=>{
  const f=fixture({attempts:4});f.deps.send=async()=>({status:503});await processNotification(f.job,f.deps);assert.equal(f.results[0].state,"blocked");
  const g=fixture();g.deps.send=async()=>({status:422});await processNotification(g.job,g.deps);assert.equal(g.results[0].state,"blocked");
});
test("expired lease or lost claim does not call provider",async()=>{
  const f=fixture({lease_until:new Date(now-1).toISOString()});await processNotification(f.job,f.deps);assert.equal(f.sends.length,0);
  const g=fixture();g.deps.pin=async()=>false;await processNotification(g.job,g.deps);assert.equal(g.sends.length,0);
});
test("customer address or session changed, wrong recipient, or revoked during retry never sends",async()=>{
  for(const patch of [{customer_email:"other@example.invalid"},{status:"refunded"},{payment_payload:{notification_outbox:"v1",checkout_session_id:"cs_test_other",payment_status:"paid"}}]){
    const f=fixture({},patch);await processNotification(f.job,f.deps);assert.equal(f.sends.length,0);assert.equal(f.results[0].state,"blocked");}
  const f=fixture();let reads=0;f.deps.readOrder=async()=>++reads===1?f.order:{...f.order,status:"cancelled"};
  await processNotification(f.job,f.deps);assert.equal(f.sends.length,0);assert.equal(f.results[0].state,"blocked");
  const g=fixture();g.deps.build=async()=>({from:"shop@example.invalid",to:["payer@example.invalid"],subject:"test",html:"fake"});
  await processNotification(g.job,g.deps);assert.equal(g.sends.length,0);assert.equal(g.results[0].state,"blocked");
});
test("payload changes after uncertain send are blocked, never reused with changed content",async()=>{
  const f=fixture({payload_hash:"previous-different"});await processNotification(f.job,f.deps);assert.equal(f.sends.length,0);assert.equal(f.results[0].last_reason,"payload_changed");
});
test("owner and customer have separate idempotency namespaces",()=>{
  const f=fixture();assert.notEqual(keyFor(f.job),keyFor({...f.job,recipient_role:"owner"}));
});
test("new receipt token bound to order and recipient; cannot reuse old shared token",()=>{
  process.env.ORDER_ACCESS_SECRET="synthetic-fixture-secret-never-real";
  try {
    const f=fixture();const token=orderEmailAccessToken(f.job.order_id,f.job.customer_email);
    assert.equal(validOrderEmailAccessToken(f.job.order_id,f.job.customer_email,token),true);
    assert.equal(validOrderEmailAccessToken("other-order",f.job.customer_email,token),false);
    assert.equal(validOrderEmailAccessToken(f.job.order_id,"payer@example.invalid",token),false);
    assert.notEqual(token,orderAccessToken(f.job.order_id));
  } finally {delete process.env.ORDER_ACCESS_SECRET;}
});

test("new email-link authorization requires opt-in, current payment evidence and current recipient",()=>{
  process.env.ORDER_ACCESS_SECRET="synthetic-fixture-secret-never-real";
  try {
    const f=fixture();const token=orderEmailAccessToken(f.job.order_id,f.job.customer_email);
    assert.equal(canUseOrderEmailAccess(f.order,f.job.order_id,token),true);
    for (const patch of [{status:"refunded"},{status:"pending"},{paid_at:null},{payment_payload:{}},{customer_email:"changed@example.invalid"}]) {
      assert.equal(canUseOrderEmailAccess({...f.order,...patch},f.job.order_id,token),false);
    }
  } finally {delete process.env.ORDER_ACCESS_SECRET;}
});
