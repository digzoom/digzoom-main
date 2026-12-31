# P49 v10 — administrative settings read boundary (QA only)

Source base c90f6fab04df977b7b4b9c06e52a40ec82795fb8. Central P49 still OPEN. Independent of v9 preview signing, prior merchant RPC/Storage tests and Stripe billing. Code search for useStoreSettings returned only the hook and AdminDashboard SettingsTab; listSettings referenced by hook and router/test. The settings table source migration 001_store_settings.sql contains updated_by (auth user UUID) and updated_at; old router listSettings used publicQuery and select('*'). Local regression on the original handler returned HTTP 200 to anonymous rather than 401, with synthetic unplanned fields in backend row. This is not an assertion about observed production data or a live attack.

Changed only the QA router: use existing server-verified admin AAL2 gate; select and return the nine fields required by SettingsTab, not updater identity, timestamps or other metadata; generic DB error rather than provider details. No authorization broadened. If a future public settings reader is needed, create a separate explicitly reviewed public DTO with whitelisted public keys. No new user or live session.

Nine local Node 24 tests on actual Netlify handler, actual router and actual verification/middleware helpers; fake tRPC fetch adapter, Auth, role DB and settings DB. Anonymous, cookie-only, ordinary user AAL2, admin AAL1, unverified JWT, mismatched token identity, role lookup failure blocked before settings reads. Verified synthetic admin AAL2 received exact nine fields even when mock returned extra columns, and DB failure redacted provider error. Original first test failed, changed 9/9 PASS. Reproduce node scripts/qa/p49-settings-privacy.test.mjs. This is not live JWT/SDK/browser verification. No network, payments, deployment or database writes.

## Direct PostgREST residual — not executed
Source migration enables RLS but its SELECT policy allows everyone and FOR ALL policy checks admin role only, not AAL2. Runtime API protection therefore does not close direct PostgREST if direct grants still exist. These policies are source observations, not actual live ACL. Need authorized isolated environment and current grant/policy inspection before any candidate deployment; do not run in shared or production DB. Read-only preflight:
```sql
select grantee,privilege_type from information_schema.role_table_grants where table_schema='public' and table_name='store_settings';
select grantee,column_name,privilege_type from information_schema.role_column_grants where table_schema='public' and table_name='store_settings';
select policyname,roles,cmd,qual,with_check from pg_policies where schemaname='public' and tablename='store_settings';
select has_table_privilege('anon','public.store_settings','SELECT') anon_read,
       has_table_privilege('authenticated','public.store_settings','SELECT') member_read,
       has_table_privilege('service_role','public.store_settings','SELECT') backend_read;
```
If direct access is present and no authorized consumer depends on it, stage an explicitly reviewed service-only table access migration with exact revocations (including any column-level grants, inherited grants and RPC/views checked separately), no broad schema changes; test actual anon and authenticated JWT direct read and write denial, AAL2 handler positive, direct admin AAL1 denial, service backend allowed, no unexpected access. Preserve existing audited grants and rollback plan. Do not assume policy alone grants or revokes access. No schema/ACL mutation performed. P49 subcriterion local API read boundary only CLOSED QA, direct route and commercial gates OPEN.
