import {createInterface} from 'node:readline';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';

const rl=createInterface({input:process.stdin});
const it=rl[Symbol.asyncIterator]();
let seq=0, sends=0;
async function request(op,args){
  const id=++seq;
  console.log("P47_REQUEST "+JSON.stringify({id,op,args}));
  const response=await it.next();
  if(response.done)throw Error("QA bridge terminated");
  const obj=JSON.parse(response.value);
  if(obj.id!==id)throw Error("QA response order mismatch");
  if(obj.error)throw Error("QA SQL bridge failed");
  return {data:obj.data,error:null};
}
import {configureBridge} from "./p47-dispatch-sql-stub.mjs";
configureBridge(request);
const own=new URL("./p47-dispatch-sql-stub.mjs",import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){
  if(context.parentURL?.endsWith("/paid-notification-dispatch.ts")){
    if(specifier==="./supabase-admin"||specifier==="./order-confirmation")
      return {url:own,shortCircuit:true};
    if(specifier==="./shared-payment"||specifier==="./paid-notification-worker")
      return nextResolve(specifier+".ts",context);
  }
  return nextResolve(specifier,context);
}});
process.env.DIGZOOM_ORDER_OUTBOX_ENABLED="true";
process.env.DIGZOOM_ORDER_OUTBOX_SEND_ENABLED="true";
process.env.RESEND_API_KEY="QA-NOT-A-LIVE-KEY";
process.env.ORDER_ACCESS_SECRET="QA-DISPATCH-ONLY-NOT-LIVE";
process.env.DIGZOOM_ORDER_DELIVERY_ORIGIN="https://digzoom-qa.example.invalid";
process.env.ORDER_FROM_EMAIL="QA <qa@example.invalid>";
globalThis.fetch=async(input,init)=>{
  assert.equal(String(input),"https://api.resend.com/emails");
  assert.equal(init.method,"POST");
  assert.equal(init.headers.Authorization,"Bearer QA-NOT-A-LIVE-KEY");
  const mail=JSON.parse(init.body);
  assert.deepEqual(mail.to,["customer@example.invalid"]);
  assert.equal(init.headers["Idempotency-Key"],"digzoom-recipient-outbox-v1-p47-integration-qa");
  assert.match(mail.html,/https:\/\/digzoom-qa\.example\.invalid\/thank-you\?order_id=p47-integration-qa#delivery_token=[a-f0-9]{64}/);
  assert.equal(++sends,1);
  return new Response(JSON.stringify({id:"synthetic-provider-accepted-p47"}),{status:200,headers:{"Content-Type":"application/json"}});
};
try{
  const {dispatchPaidNotifications}=await import("../netlify/lib/paid-notification-dispatch.ts");
  await dispatchPaidNotifications();
  assert.equal(sends,1);
  console.log("P47_DISPATCH_PASS "+JSON.stringify({requests:seq,mockProviderCalls:sends,externalNetworkCalls:0}));
}catch(e){
  console.error("P47_DISPATCH_FAIL "+e.message);process.exitCode=1;
}finally{rl.close();process.stdin.pause();}
