import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createInterface} from 'node:readline';
const rl=createInterface({input:process.stdin});
const it=rl[Symbol.asyncIterator]();
let calls=0;
globalThis.__p49SqlAdmin=()=>({from(table){assert.equal(table,'client_error_logs');return {async insert(row){
  assert.deepEqual(row,{message:'unhandled_rejection',source:'browser',stack:null,page_url:'checkout',user_agent:null});
  calls++;console.log('P49_SQL_REQUEST '+JSON.stringify({id:calls,op:'insert_fixture',row}));
  const reply=await it.next();if(reply.done)throw Error('bridge ended');
  const response=JSON.parse(reply.value);assert.equal(response.id,calls);
  return {error:response.ok?null:{message:'fixture failed'}};
}};}});
const root=new URL('../netlify/functions/client-error.ts',import.meta.url).href;
const helper=new URL('../src/lib/client-error-privacy.ts',import.meta.url).href;
const hooks=registerHooks({resolve(specifier,c,next){
 if(c.parentURL===root&&specifier==='../lib/supabase-admin')return {url:'data:text/javascript,export const getSupabaseAdmin=globalThis.__p49SqlAdmin;',shortCircuit:true};
 if(c.parentURL===root&&specifier==='../../src/lib/client-error-privacy')return next(helper,c);
 return next(specifier,c);
}});
try{
 const {handler}=await import(root);
 const result=await handler({httpMethod:'POST',body:JSON.stringify({kind:'unhandled_rejection',route:'checkout',stack:'qa-private',message:'synthetic@example.invalid',page_url:'https://example.invalid/?token=fake'}),headers:{'user-agent':'qa-private'}},{});
 assert.equal(result.statusCode,204);assert.equal(calls,1);
 console.log('P49_DB_BRIDGE_PASS requests=1 status=204 external_sdk_http=0');
}catch(e){console.error('P49_DB_BRIDGE_FAIL '+e.message);process.exitCode=1;}finally{hooks.deregister();rl.close();process.stdin.pause();delete globalThis.__p49SqlAdmin;}
