import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const moduleFor = (id) => import(`../src/lib/paid-email-link.ts?fixture=${id}`);
const tok = "a".repeat(64);
function fake(path, search, hash, fail = false) {
  const location = {pathName:path,pathname:path,search,hash};
  const updates = [];
  const browser = {location,history:{state:{existing:true},replaceState(state,unused,url){
    if (fail) throw Error("synthetic replace failure");
    updates.push({state,url});
    location.hash = "";
  }}};
  return {browser,updates};
}
test("valid email route scrubbed before module app load; bearer remains in memory, not URL",async()=>{
  const mod = await moduleFor(1);const f=fake("/thank-you","?order_id=DZ-123456",`#delivery_token=${tok}`);
  assert.deepEqual(mod.capturePaidEmailLink(f.browser),{orderId:"DZ-123456",token:tok});
  assert.equal(f.browser.location.hash,"");assert.equal(f.updates[0].url,"/thank-you?order_id=DZ-123456");
  assert.deepEqual(mod.getInitialPaidEmailLink(f.browser.location),{orderId:"DZ-123456",token:tok});
  assert.equal(mod.isPrivatePaidEmailVisit(),true);
});
test("duplicate or malformed bearer is scrubbed and never accepted",async()=>{
  for(const [i,hash] of ["#delivery_token=not-a-token",`#delivery_token=${tok}&delivery_token=${tok}`].entries()){
    const mod=await moduleFor(10+i);const f=fake("/thank-you","?order_id=DZ-123456",hash);
    assert.equal(mod.capturePaidEmailLink(f.browser).token,null);assert.equal(f.browser.location.hash,"");
    assert.equal(mod.isPrivatePaidEmailVisit(),true);
  }
});
test("missing or duplicate order identity does not permit stored-order fallback",async()=>{
  for(const [i,search] of ["","?order_id=DZ-123456&order_id=DZ-789012"].entries()){
    const mod=await moduleFor(20+i);const f=fake("/thank-you",search,`#delivery_token=${tok}`);
    assert.deepEqual(mod.capturePaidEmailLink(f.browser),{orderId:"",token:null});
  }
});
test("navigation to a different order never reuses captured bearer",async()=>{
  const mod=await moduleFor(30);const f=fake("/thank-you","?order_id=DZ-123456",`#delivery_token=${tok}`);
  mod.capturePaidEmailLink(f.browser);f.browser.location.search="?order_id=DZ-987654";
  assert.equal(mod.getInitialPaidEmailLink(f.browser.location),null);
});
test("legacy shared-payment query token and unrelated anchors remain unchanged",async()=>{
  const mod=await moduleFor(40);const f=fake("/thank-you","?order_id=DZ-123456&access_token=legacy","#details");
  assert.equal(mod.capturePaidEmailLink(f.browser),null);assert.equal(f.updates.length,0);assert.equal(mod.isPrivatePaidEmailVisit(),false);
});
test("history failure fails closed before app import",async()=>{
  const mod=await moduleFor(50);const f=fake("/thank-you","?order_id=DZ-123456",`#delivery_token=${tok}`,true);
  assert.throws(()=>mod.capturePaidEmailLink(f.browser));assert.equal(mod.isPrivatePaidEmailVisit(),false);
});
test("entry imports app only after scrub; private route opts out of both analytics wrappers and stale credentials",()=>{
  const read=p=>fs.readFileSync(new URL(p,import.meta.url),"utf8");
  const entry=read("../src/bootstrap.ts"),html=read("../index.html"),main=read("../src/main.tsx"),page=read("../src/pages/ThankYou.tsx");
  assert.match(html,/src="\/src\/bootstrap\.ts"/);
  assert.equal((entry.match(/^import /gm)||[]).length,1);
  assert.ok(entry.indexOf("capturePaidEmailLink(window)")<entry.indexOf('import("./main.tsx")'));
  assert.ok(main.includes("privateEmailVisit ? <App /> : <AnalyticsProvider>"));
  assert.ok(main.includes("!privateEmailVisit && posthogToken && posthogHost"));
  assert.ok(page.includes("if (emailVisit) return emailVisit.orderId;"));
  assert.ok(page.includes("if (emailVisit) return '';"));
  assert.ok(page.includes("if (emailVisit) return emailVisit.token || '';"));
});
