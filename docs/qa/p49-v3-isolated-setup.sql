BEGIN;
CREATE SCHEMA p49qa_privacy_20261227;
REVOKE ALL ON SCHEMA p49qa_privacy_20261227 FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA p49qa_privacy_20261227 TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA p49qa_privacy_20261227 REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA p49qa_privacy_20261227 REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA p49qa_privacy_20261227 REVOKE ALL ON FUNCTIONS FROM anon, authenticated, service_role;
CREATE TABLE p49qa_privacy_20261227.client_error_logs (
 id bigint generated always as identity primary key, message text not null, source text, stack text, page_url text, user_agent text, created_at timestamptz not null default now()
);
ALTER TABLE p49qa_privacy_20261227.client_error_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE p49qa_privacy_20261227.client_error_logs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON p49qa_privacy_20261227.client_error_logs FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE p49qa_privacy_20261227.client_error_logs_id_seq FROM PUBLIC, anon, authenticated, service_role;
GRANT INSERT ON p49qa_privacy_20261227.client_error_logs TO service_role;
GRANT USAGE ON SEQUENCE p49qa_privacy_20261227.client_error_logs_id_seq TO service_role;
CREATE TABLE p49qa_privacy_20261227.qa_sessions (session_id uuid primary key,user_id uuid not null,expires_at timestamptz not null,revoked_at timestamptz);
ALTER TABLE p49qa_privacy_20261227.qa_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE p49qa_privacy_20261227.qa_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON p49qa_privacy_20261227.qa_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON p49qa_privacy_20261227.qa_sessions TO authenticated;
CREATE POLICY session_guard ON p49qa_privacy_20261227.qa_sessions FOR SELECT TO authenticated USING (
 (select auth.uid())=user_id AND (select auth.jwt()->>'session_id')=session_id::text
 AND (select auth.jwt()->>'aal')='aal2' AND expires_at>now() AND revoked_at IS NULL
 AND coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true'
);
INSERT INTO p49qa_privacy_20261227.qa_sessions VALUES
 ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',now()+interval '20 minutes',null),
 ('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000001',now()-interval '1 minute',null),
 ('00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000001',now()+interval '20 minutes',now()),
 ('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002',now()+interval '20 minutes',null);
CREATE FUNCTION p49qa_privacy_20261227.qa_internal_probe() RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path='' AS 'SELECT 1';
REVOKE ALL ON FUNCTION p49qa_privacy_20261227.qa_internal_probe() FROM PUBLIC, anon, authenticated, service_role;
DO $$BEGIN
 IF has_schema_privilege('anon','p49qa_privacy_20261227','USAGE') THEN RAISE EXCEPTION 'anon schema';END IF;
 IF has_table_privilege('anon','p49qa_privacy_20261227.client_error_logs','INSERT') OR has_table_privilege('authenticated','p49qa_privacy_20261227.client_error_logs','INSERT') OR has_table_privilege('authenticated','p49qa_privacy_20261227.client_error_logs','SELECT') THEN RAISE EXCEPTION 'client log privileges';END IF;
 IF NOT has_table_privilege('service_role','p49qa_privacy_20261227.client_error_logs','INSERT') OR has_table_privilege('service_role','p49qa_privacy_20261227.client_error_logs','SELECT') OR has_table_privilege('service_role','p49qa_privacy_20261227.client_error_logs','UPDATE') OR has_table_privilege('service_role','p49qa_privacy_20261227.client_error_logs','DELETE') THEN RAISE EXCEPTION 'service scope';END IF;
 IF has_function_privilege('anon','p49qa_privacy_20261227.qa_internal_probe()','EXECUTE') OR has_function_privilege('authenticated','p49qa_privacy_20261227.qa_internal_probe()','EXECUTE') THEN RAISE EXCEPTION 'function public execute';END IF;
 IF has_table_privilege('authenticated','p49qa_privacy_20261227.qa_sessions','UPDATE') OR has_table_privilege('authenticated','p49qa_privacy_20261227.qa_sessions','INSERT') THEN RAISE EXCEPTION 'session writes';END IF;
END$$;
COMMIT;
SELECT 'p49_setup_pass' AS result;