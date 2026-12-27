import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const stub = {
  '@trpc/server': `export class TRPCError extends Error { constructor(o){super(o.message);this.code=o.code} };const procedure={steps:[],use(fn){return {...this,steps:[...this.steps,fn]}}};export const initTRPC={context:()=>({create:()=>({router:x=>x,procedure,middleware:fn=>fn})})};`,
  './supabase-admin': `export const getSupabaseAdmin=()=>globalThis.__p49DB;`,
  '@contracts/constants': `export const ErrorMessages={unauthenticated:'unauthenticated',insufficientRole:'forbidden'};`,
  'superjson': 'export default {};',
};
const hooks=registerHooks({resolve(spec,ctx,next){if(Object.hasOwn(stub,spec))return {url:'data:text/javascript,'+encodeURIComponent(stub[spec]),shortCircuit:true};if(spec==='./admin-mfa-server')return next(spec+'.ts',ctx);return next(spec,ctx)}});
const {verifySupabaseToken, adminQuery, authedQuery}=await import('../netlify/lib/trpc.ts');
const legacy=await import('../api/middleware.ts');
const {hasAdminAal2}=await import('../netlify/lib/admin-mfa-server.ts');
const originalFetch=globalThis.fetch;
const id='00000000-0000-4000-8000-000000000001';
const session='00000000-0000-4000-8000-000000000002';
const makeToken=(overrides={})=>['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:id,role:'authenticated',aal:'aal2',session_id:session,exp:Math.floor(Date.now()/1000)+600,...overrides})).toString('base64url'),'synthetic'].join('.');
let authOK,authId,role,active,error,calls,profileRole;
function reset(){authOK=true;authId=id;role='admin';active=true;error=null;calls=0;profileRole='user';globalThis.fetch=async(_url,opts)=>{assert.match(opts.headers.Authorization,/^Bearer /);calls++;return {ok:authOK,json:async()=>({id:authId,email:'synthetic@example.invalid'})}};globalThis.__p49DB={from(table){return {select(){return this},eq(){return this},maybeSingle:async()=>table==='user_roles'?{data:role===null?null:{role,is_active:active},error}:{data:{role:profileRole},error:null}}}}}
async function run(query,user,extra={}){let effects=0;const ctx={user,...extra};async function step(i,c){if(i===query.steps.length){effects++;return 200}return query.steps[i]({ctx:c,next:({ctx})=>step(i+1,ctx)})}try{return {status:await step(0,ctx),effects}}catch(e){return {status:e.code,effects}}}
const cases=[
 ['invalid Auth token',()=>{authOK=false}, {},'UNAUTHORIZED'],
 ['AAL1 admin blocked',()=>{}, {aal:'aal1'},'FORBIDDEN'],
 ['AAL2 admin allowed',()=>{}, {},200],
 ['AAL2 nonadmin blocked',()=>{role='user'}, {},'FORBIDDEN'],
 ['revoked role blocked',()=>{active=false}, {},'FORBIDDEN'],
 ['role database error fails closed',()=>{error={code:'QA'}}, {},'UNAUTHORIZED'],
 ['mismatched subject blocked',()=>{}, {sub:'other'},'FORBIDDEN'],
 ['expired claim blocked',()=>{}, {exp:1},'FORBIDDEN'],
 ['missing claim blocked',()=>{}, {aal:undefined},'FORBIDDEN'],
 ['non-authenticated claim blocked',()=>{}, {role:'service_role'},'FORBIDDEN'],
 ['missing session blocked',()=>{}, {session_id:null},'FORBIDDEN'],
 ['metadata spoof blocked',()=>{}, {aal:'aal1',user_metadata:{aal:'aal2',role:'admin'}},'FORBIDDEN'],
];
for(const [name,prep,claims,expected] of cases)test(name,async()=>{reset();prep();const u=await verifySupabaseToken(makeToken(claims));const r=await run(adminQuery,u);assert.deepEqual(r,{status:expected,effects:expected===200?1:0});assert.equal(calls,1)});
test('ordinary authenticated customer remains allowed at AAL1',async()=>{reset();role='user';assert.deepEqual(await run(authedQuery,await verifySupabaseToken(makeToken({aal:'aal1'}))),{status:200,effects:1})});
test('legacy cookie admin without verified AAL2 is denied',async()=>{assert.deepEqual(await run(legacy.adminQuery,{role:'admin'}),{status:'FORBIDDEN',effects:0})});
test('legacy server-verified admin can proceed',async()=>{assert.deepEqual(await run(legacy.adminQuery,{role:'admin'},{adminAal2:true}),{status:200,effects:1})});
test('merchant privilege flag refuses AAL1 and checks both admin paths',async()=>{reset();assert.equal(hasAdminAal2(await verifySupabaseToken(makeToken({aal:'aal1'}))),false);assert.equal(hasAdminAal2(await verifySupabaseToken(makeToken())),true);const source=readFileSync(new URL('../netlify/functions/merchant.ts',import.meta.url),'utf8');assert.match(source,/const isAdmin=hasAdminAal2\(user\)/);assert.equal((source.match(/if\(!isAdmin\)return result\(403/g)||[]).length,2)});
test('unavailable Auth service never resolves admin',async()=>{reset();globalThis.fetch=async()=>{throw Error('offline')};assert.deepEqual(await run(adminQuery,await verifySupabaseToken(makeToken())),{status:'UNAUTHORIZED',effects:0})});
test.after(()=>{globalThis.fetch=originalFetch;delete globalThis.__p49DB;hooks.deregister()});
