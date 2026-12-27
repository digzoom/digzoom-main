import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes, createRequire } from "node:module";
import { createServer } from "node:http";
const { chromium } = createRequire(import.meta.url)("playwright");

test("real Chromium: scrub in browser history before app import; no persisted bearer or external request", async () => {
  const tok = "b".repeat(64);
  const helperJs = stripTypeScriptTypes(readFileSync(new URL("../src/lib/paid-email-link.ts", import.meta.url), "utf8"));
  // Actual bootstrap with only module filenames adapted to native-browser JS.
  const bootstrapJs = readFileSync(new URL("../src/bootstrap.ts", import.meta.url), "utf8")
    .replace('./lib/paid-email-link"', './lib/paid-email-link.js"')
    .replace('./main.tsx"', './main-fixture.js"');
  const mainFixture = `import {getInitialPaidEmailLink,isPrivatePaidEmailVisit} from "./lib/paid-email-link.js";
    // Deliberately mock app/telemetry initialization; this is NOT the React application.
    const value = getInitialPaidEmailLink(location);
    window.__qa = { hash: location.hash, privateMode: isPrivatePaidEmailVisit(),
      tokenMatches: value?.token === "${tok}", orderId: value?.orderId,
      storageContainsBearer: Object.values(localStorage).some(x => x.includes("${tok}")) ||
        Object.values(sessionStorage).some(x => x.includes("${tok}")) };
    document.getElementById("root").textContent = "Synthetic private order route";`;
  const requests = [];
  const server = createServer((req,res)=>{
    requests.push(req.url);
    if(req.url.startsWith("/thank-you")) {
      res.setHeader("Content-Type","text/html");res.end('<div id="root"></div><script type="module" src="/bootstrap.js"></script>');
    } else if(req.url==="/bootstrap.js"||req.url==="/lib/paid-email-link.js"||req.url==="/main-fixture.js") {
      res.setHeader("Content-Type","text/javascript");
      res.end(req.url==="/bootstrap.js"?bootstrapJs:req.url==="/lib/paid-email-link.js"?helperJs:mainFixture);
    } else {res.statusCode=404;res.end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin = "http://127.0.0.1:"+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
    const page=await browser.newPage();
    const blockedExternal=[];
    await page.route("**/*",route=>{if(route.request().url().startsWith(origin+"/"))return route.continue();blockedExternal.push(route.request().url());return route.abort();});
    await page.goto(origin+"/thank-you?order_id=DZ-PRIVATE-QA#delivery_token="+tok);
    await page.waitForFunction(()=>window.__qa);
    const result=await page.evaluate(()=>window.__qa);
    assert.deepEqual(result,{hash:"",privateMode:true,tokenMatches:true,orderId:"DZ-PRIVATE-QA",storageContainsBearer:false});
    assert.equal(page.url(),origin+"/thank-you?order_id=DZ-PRIVATE-QA");
    assert.equal(requests.some(x=>x.includes(tok)),false);
    assert.deepEqual(blockedExternal,[]);
    // Browser navigation/history change: verify the private token cannot cross into another order.
    const other=await page.evaluate(async()=>{
      history.pushState(null,"","/thank-you?order_id=DZ-OTHER-QA");
      const {getInitialPaidEmailLink}=await import("/lib/paid-email-link.js");
      return getInitialPaidEmailLink(location);
    });
    assert.equal(other,null);
  } finally {
    if(browser) await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
