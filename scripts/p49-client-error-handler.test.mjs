// Run: node --test scripts/p49-client-error-handler.test.mjs
// Actual Netlify handler with a strictly in-memory Supabase adapter; no external requests.
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const calls = [];
let mode = 'ok';
globalThis.__p49FakeAdmin = () => ({
  from(table) {
    assert.equal(table, 'client_error_logs');
    return { async insert(row) {
      calls.push(structuredClone(row));
      if (mode === 'throw') throw new Error('synthetic private storage error');
      return { error: mode === 'error' ? { message: 'synthetic private storage error' } : null };
    } };
  },
});
const handlerUrl = new URL('../netlify/functions/client-error.ts', import.meta.url).href;
const helperUrl = new URL('../src/lib/client-error-privacy.ts', import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === handlerUrl && specifier === '../lib/supabase-admin') {
      return { url: 'data:text/javascript,export const getSupabaseAdmin = globalThis.__p49FakeAdmin;', shortCircuit: true };
    }
    if (context.parentURL === handlerUrl && specifier === '../../src/lib/client-error-privacy') {
      return next(helperUrl, context);
    }
    return next(specifier, context);
  },
});
const { handler } = await import(handlerUrl);
const event = (input, extra = {}) => ({
  httpMethod: 'POST', body: JSON.stringify(input), headers: {'user-agent':'synthetic-private-agent'}, ...extra
});
const expect = async (e, status, count) => {
  const before = calls.length;
  const result = await handler(e, {});
  assert.equal(result.statusCode, status);
  assert.equal(result.body, '');
  assert.equal(calls.length - before, count);
};
test('valid request invokes exact safe insert, not headers/raw details', async () => {
  await expect(event({kind:'window_error',route:'product',message:'fake@example.invalid',stack:'synthetic-secret',page_url:'https://example.invalid/?token=fake',source:'private',user_agent:'fake'}),204,1);
  assert.deepEqual(calls.at(-1),{message:'window_error',source:'browser',stack:null,page_url:'product',user_agent:null});
});
test('non-POST request never accesses storage', async () => await expect(event({kind:'window_error',route:'home'},{httpMethod:'GET'}),405,0));
test('invalid JSON never accesses storage', async () => await expect(event({}, {body:'{'}),400,0));
test('encoded request rejected before storage', async () => await expect(event({}, {isBase64Encoded:true}),400,0));
test('oversize multibyte request rejected by byte count', async () => {
  const e=event({kind:'window_error',route:'home',extra:'ع'.repeat(250)});
  assert.ok(e.body.length < 512); assert.ok(Buffer.byteLength(e.body)>512); await expect(e,400,0);
});
test('legacy raw event rejected without writes', async () => await expect(event({message:'fake@example.invalid',page_url:'https://example.invalid/?token=fake'}),400,0));
test('forged route rejected without writes', async () => await expect(event({kind:'window_error',route:'home?token=fake'}),400,0));
test('database returns error: 503 with no sensitive response', async () => {mode='error'; try {await expect(event({kind:'window_error',route:'home'}),503,1);} finally {mode='ok';}});
test('database throws: 503 with no sensitive response', async () => {mode='throw'; try {await expect(event({kind:'window_error',route:'home'}),503,1);} finally {mode='ok';}});
test('unhandled rejection can be accepted after transient failure', async () => await expect(event({kind:'unhandled_rejection',route:'auth'}),204,1));
test.after(()=>{hooks.deregister(); delete globalThis.__p49FakeAdmin;});
