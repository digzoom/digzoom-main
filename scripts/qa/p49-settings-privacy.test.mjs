import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {randomUUID} from 'node:crypto';
const src=p=>process.env.P49_INPUT?JSON.parse(process.env.P49_INPUT)[p]:readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const load=(p,scope,names)=>new Function(...Object.keys(scope),stripTypeScriptTypes(src(p),{mode:'transform'}).replace(/^import .*;$/gm,'').replace(/^export /gm,'')+'\nreturn {'+names.join(',')+'};')(...Object.values(scope));
class TRPCError extends Error{constructor({message,code}){super(message);this.code=code;}}
const procedure=(mw=[])=>({use:f=>procedure([...mw,f]),input:()=>procedure(mw),query:fn=>({mw,fn}),mutation:fn=>({mw,fn})});
const initTRPC={context:()=>({create:()=>({router:r=>r,procedure:procedure(),middleware:f=>f})})};
let chain;chain=new Proxy(()=>chain,{get:()=>chain,apply:()=>chain});
const uuid='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222';
const jwt=(aal,extra={})=>['fixture',Buffer.from(JSON.stringify({sub:uuid,role:'authenticated',session_id:session,aal,exp:Math.floor(Date.now()/1000)+600,...extra})).toString('base64url'),'fixture'].join('.');
let tokens,role,roleLookupError,storeError,settingsReads,projection,filters,dbLogs,authCalls;
function reset(){tokens=new Set();role='admin';roleLookupError=false;storeError=false;settingsReads=0;projection='';filters=[];dbLogs=[];authCalls=0}
const row={id:9,key:'store_name',value:'fixture brand',group_name:'general',label_ar:'اسم',label_en:'Name',input_type:'text',options:null,sort_order:1,updated_by:'PRIVATE_FIXTURE_OWNER',updated_at:'PRIVATE_FIXTURE_TS',is_active:true,unplanned:'PRIVATE_FIXTURE_EXTRA'};
const store={select(s){projection=s;settingsReads++;return this},eq(k,v){filters.push([k,v]);return this},order(k,v){filters.push([k,v]);return this},then(resolve){resolve(storeError?{error:{message:'PRIVATE_FIXTURE_DB_ERROR'}}:{data:[row]})}};
const authDb={select(){return this},eq(){return this},maybeSingle(){return roleLookupError?{error:{message:'PRIVATE_FIXTURE_ROLE'}}:{data:{role,is_active:true}}}};
const db={from(name){if(name==='user_roles')return authDb;if(name==='store_settings')return store;throw new Error('Unexpected db table '+name)}};
const logs={error:(...x)=>dbLogs.push(x),warn:()=>{},log:()=>{}};
const fakeFetch=async(_url,options)=>{authCalls++;let tok=options.headers.Authorization.slice(7);return tokens.has(tok)?Response.json({id:uuid,email:'fixture@example.invalid'}):Response.json({},{status:401})};
const common={process,Buffer,console:logs,fetch:fakeFetch,getSupabaseAdmin:()=>db,TRPCError,initTRPC,z:chain,randomUUID};
const mfa=load('netlify/lib/admin-mfa-server.ts',common,['verifiedAal2','hasAdminAal2']);
const trpc=load('netlify/lib/trpc.ts',{...common,...mfa},['createRouter','publicQuery','authedQuery','adminQuery','verifySupabaseToken']);
const {adminRouter}=load('netlify/lib/admin-router.ts',{...common,...trpc},['adminRouter']);
const fakeFetchHandler=async({router,req,createContext,onError})=>{assert.equal(new URL(req.url).pathname,'/api/listSettings');const ctx=await createContext();let def=router.listSettings;const run=(i,current)=>i===def.mw.length?def.fn({ctx:current}):def.mw[i]({ctx:current,next:({ctx})=>run(i+1,ctx)});try{return Response.json({result:await run(0,ctx)})}catch(error){onError({path:'listSettings',error});return Response.json({error:error.message},{status:error.code==='UNAUTHORIZED'?401:error.code==='FORBIDDEN'?403:500})}};
const {handler}=load('netlify/functions/api.ts',{...common,...trpc,adminRouter,fetchRequestHandler:fakeFetchHandler},['handler']);
const req=(token,other={})=>handler({httpMethod:'GET',rawUrl:'https://fixture.example/api/listSettings',headers:{...(token?{authorization:'Bearer '+token}:{}),...other}});
let n=0;async function check(name,fn){reset();await fn();n++;console.log('PASS',name)}
await check('anonymous no settings read',async()=>{assert.equal((await req()).statusCode,401);assert.equal(settingsReads,0)});
await check('cookie-only does not open settings',async()=>{assert.equal((await req(null,{cookie:'role=admin;aal=aal2'})).statusCode,401);assert.equal(settingsReads,0)});
await check('normal user AAL2 no settings read',async()=>{role='user';let t=jwt('aal2');tokens.add(t);assert.equal((await req(t)).statusCode,403);assert.equal(settingsReads,0)});
await check('admin AAL1 no settings read',async()=>{let t=jwt('aal1');tokens.add(t);assert.equal((await req(t)).statusCode,403);assert.equal(settingsReads,0)});
await check('unverified bearer AAL2 no settings read',async()=>{assert.equal((await req(jwt('aal2'))).statusCode,401);assert.equal(settingsReads,0);assert.equal(authCalls,1)});
await check('admin mismatched token identity no settings read',async()=>{let t=jwt('aal2',{sub:session});tokens.add(t);assert.equal((await req(t)).statusCode,403);assert.equal(settingsReads,0)});
await check('role lookup failure no settings read',async()=>{let t=jwt('aal2');tokens.add(t);roleLookupError=true;assert.equal((await req(t)).statusCode,401);assert.equal(settingsReads,0)});
await check('AAL2 admin exact DTO and bounded projection',async()=>{let t=jwt('aal2');tokens.add(t);let r=await req(t);assert.equal(r.statusCode,200);assert.equal(settingsReads,1);assert.equal(projection,'id,key,value,group_name,label_ar,label_en,input_type,options,sort_order');assert.deepEqual(filters[0],['is_active',true]);assert.deepEqual(Object.keys(JSON.parse(r.body).result[0]).sort(),projection.split(',').sort());assert.ok(!r.body.includes('PRIVATE_FIXTURE'))});
await check('settings storage failure hides provider error',async()=>{let t=jwt('aal2');tokens.add(t);storeError=true;let r=await req(t);assert.equal(r.statusCode,500);assert.ok(!r.body.includes('PRIVATE_FIXTURE'));assert.ok(!JSON.stringify(dbLogs).includes('PRIVATE_FIXTURE'));});
console.log('PASS COUNT',n);
