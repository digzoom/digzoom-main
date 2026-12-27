BEGIN;
CREATE SCHEMA p49qa_retention_close_20261227;
REVOKE ALL ON SCHEMA p49qa_retention_close_20261227 FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE p49qa_retention_close_20261227.policy (category text PRIMARY KEY, days integer CHECK(days>0), approved boolean NOT NULL DEFAULT false);
CREATE TABLE p49qa_retention_close_20261227.records (id int PRIMARY KEY, tenant text NOT NULL, category text NOT NULL, closed_at timestamptz, legal_hold boolean NOT NULL DEFAULT false,payload text NOT NULL);
CREATE TABLE p49qa_retention_close_20261227.audit (tenant text NOT NULL, category text NOT NULL, deleted_count int NOT NULL CHECK(deleted_count>0), evaluated_at timestamptz NOT NULL);
ALTER TABLE p49qa_retention_close_20261227.policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE p49qa_retention_close_20261227.policy FORCE ROW LEVEL SECURITY;
ALTER TABLE p49qa_retention_close_20261227.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE p49qa_retention_close_20261227.records FORCE ROW LEVEL SECURITY;
ALTER TABLE p49qa_retention_close_20261227.audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE p49qa_retention_close_20261227.audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA p49qa_retention_close_20261227 FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO p49qa_retention_close_20261227.policy VALUES ('media',7,false),('error',30,false),('chat',90,false),('finance',NULL,false);
INSERT INTO p49qa_retention_close_20261227.records VALUES
(1,'qa-A','media','2026-12-19T00:00:00Z',false,'synthetic-old-media'),
(2,'qa-A','media','2026-12-21T00:00:00Z',false,'synthetic-fresh-media'),
(3,'qa-A','error','2026-11-26T00:00:00Z',false,'synthetic-old-error'),
(4,'qa-A','chat','2026-09-27T00:00:00Z',false,'synthetic-due-chat'),
(5,'qa-A','finance','2020-01-01T00:00:00Z',false,'synthetic-financial'),
(6,'qa-A','media','2020-01-01T00:00:00Z',true,'synthetic-legal-hold'),
(7,'qa-B','media','2020-01-01T00:00:00Z',false,'synthetic-other-tenant'),
(8,'qa-A','unknown','2020-01-01T00:00:00Z',false,'synthetic-unknown'),
(9,'qa-A','chat',NULL,false,'synthetic-open-conversation'),
(10,'qa-A','error','2026-12-28T00:00:00Z',false,'synthetic-future-event');
CREATE FUNCTION p49qa_retention_close_20261227.purge_fixture(p_tenant text,p_as_of timestamptz) RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
WITH removed AS (
 DELETE FROM p49qa_retention_close_20261227.records r USING p49qa_retention_close_20261227.policy p
 WHERE r.tenant=p_tenant AND r.category=p.category AND p.approved AND p.days IS NOT NULL
 AND NOT r.legal_hold AND r.closed_at IS NOT NULL
 AND r.closed_at<=p_as_of-make_interval(days=>p.days)
 RETURNING r.category
), logged AS (
 INSERT INTO p49qa_retention_close_20261227.audit(tenant,category,deleted_count,evaluated_at)
 SELECT p_tenant,category,count(*)::integer,p_as_of FROM removed GROUP BY category
 RETURNING deleted_count
) SELECT coalesce(sum(deleted_count),0)::integer FROM logged
$fn$;
REVOKE ALL ON FUNCTION p49qa_retention_close_20261227.purge_fixture(text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
DO $$DECLARE n int; BEGIN
 IF p49qa_retention_close_20261227.purge_fixture('qa-A','2026-12-27T00:00:00Z')<>0 THEN RAISE EXCEPTION 'unapproved policy deleted'; END IF;
 IF (SELECT count(*) FROM p49qa_retention_close_20261227.records)<>10 THEN RAISE EXCEPTION 'unapproved changed rows';END IF;
 UPDATE p49qa_retention_close_20261227.policy SET approved=true WHERE category IN ('media','error','chat');
 IF p49qa_retention_close_20261227.purge_fixture('qa-A','2026-12-27T00:00:00Z')<>3 THEN RAISE EXCEPTION 'expiry count';END IF;
 IF EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id IN (1,3,4)) THEN RAISE EXCEPTION 'expired candidates retained';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=2) THEN RAISE EXCEPTION 'fresh media lost';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=5) THEN RAISE EXCEPTION 'finance lost';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=6) THEN RAISE EXCEPTION 'legal hold lost';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=7) THEN RAISE EXCEPTION 'other tenant lost';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=8) THEN RAISE EXCEPTION 'unknown category lost';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=9) THEN RAISE EXCEPTION 'open chat lost';END IF;
 IF NOT EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.records WHERE id=10) THEN RAISE EXCEPTION 'future event lost';END IF;
 IF p49qa_retention_close_20261227.purge_fixture('qa-A','2026-12-27T00:00:00Z')<>0 THEN RAISE EXCEPTION 'repeat delete';END IF;
 IF (SELECT sum(deleted_count) FROM p49qa_retention_close_20261227.audit)<>3 OR (SELECT count(*) FROM p49qa_retention_close_20261227.audit)<>3 THEN RAISE EXCEPTION 'bad audit';END IF;
 IF EXISTS(SELECT 1 FROM p49qa_retention_close_20261227.audit WHERE tenant<>'qa-A') THEN RAISE EXCEPTION 'audit tenant';END IF;
 IF has_function_privilege('anon','p49qa_retention_close_20261227.purge_fixture(text,timestamptz)','EXECUTE') OR has_function_privilege('authenticated','p49qa_retention_close_20261227.purge_fixture(text,timestamptz)','EXECUTE') OR has_function_privilege('service_role','p49qa_retention_close_20261227.purge_fixture(text,timestamptz)','EXECUTE') THEN RAISE EXCEPTION 'execution exposed'; END IF;
END$$;
ROLLBACK;
SELECT 'P49_RETENTION_QA_PASS' AS marker,15 AS assertions,NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='p49qa_retention_close_20261227') AS rollback_verified;