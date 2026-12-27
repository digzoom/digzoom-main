-- ISOLATED QA ONLY. Synthetic schema, no real orders, no external calls.
-- Reproduction of migration at commit 1435ce7 with public.* references scoped to this schema.
-- Intentional P0001 PASS aborts the transaction. Verify schema absence afterward from a fresh session.
-- Never run on a production database. No persistent changes expected.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema p47qa_20261227_0301;
create table p47qa_20261227_0301.orders(id text primary key, status text not null, paid_at timestamptz, payment_method text, customer_email text, payment_payload jsonb);
grant usage on schema p47qa_20261227_0301 to service_role, anon, authenticated;
grant select,update,insert on p47qa_20261227_0301.orders to service_role;
insert into p47qa_20261227_0301.orders values
('old','paid',now(),'stripe','old@example.invalid','{"notification_outbox":"v1","payment_status":"paid","checkout_session_id":"cs_test_old"}'),
('optout','pending',null,'stripe','old@example.invalid','{"payment_status":"paid","checkout_session_id":"cs_test_out"}'),
('bad','pending',null,'stripe','bad@example.invalid','{"notification_outbox":"v1","payment_status":"unpaid","checkout_session_id":"cs_test_bad"}'),
('ok','pending',null,'stripe','buyer@example.invalid','{"notification_outbox":"v1","payment_status":"paid","checkout_session_id":"cs_test_ok"}'),
('free','pending',null,'stripe','free@example.invalid','{"notification_outbox":"v1","payment_status":"no_payment_required","checkout_session_id":"cs_test_free"}'),
('atomic','pending',null,'stripe',null,'{"notification_outbox":"v1","payment_status":"paid","checkout_session_id":"cs_test_atomic"}');
-- QA candidate only. No backfill; only new, explicitly opted-in Stripe confirmations.

create table p47qa_20261227_0301.digzoom_paid_notification_outbox (
  order_id text not null references p47qa_20261227_0301.orders(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('owner','customer')),
  customer_email text,
  checkout_session_id text not null,
  state text not null default 'pending' check (state in ('pending','sending','retry','accepted','blocked')),
  attempts integer not null default 0 check (attempts between 0 and 4),
  created_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  payload_hash text,
  provider_id text,
  last_reason text,
  primary key (order_id, recipient_role),
  check ((recipient_role = 'customer' and customer_email is not null) or
         (recipient_role = 'owner' and customer_email is null))
);
alter table p47qa_20261227_0301.digzoom_paid_notification_outbox enable row level security;
alter table p47qa_20261227_0301.digzoom_paid_notification_outbox force row level security;
revoke all on p47qa_20261227_0301.digzoom_paid_notification_outbox from public, anon, authenticated;
grant select, insert, update on p47qa_20261227_0301.digzoom_paid_notification_outbox to service_role;
create index digzoom_paid_notification_due_idx on p47qa_20261227_0301.digzoom_paid_notification_outbox (next_attempt_at)
  where state in ('pending','retry','sending');

create function p47qa_20261227_0301.digzoom_enqueue_paid_notification() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.status::text = 'pending' and new.status::text = 'paid'
    and new.paid_at is not null and new.payment_method = 'stripe'
    and new.payment_payload->>'notification_outbox' = 'v1'
    and new.payment_payload->>'payment_status' in ('paid','no_payment_required')
    and nullif(new.payment_payload->>'checkout_session_id','') is not null then
    insert into p47qa_20261227_0301.digzoom_paid_notification_outbox
      (order_id, recipient_role, customer_email, checkout_session_id)
    values
      (new.id, 'owner', null, new.payment_payload->>'checkout_session_id'),
      (new.id, 'customer', new.customer_email, new.payment_payload->>'checkout_session_id')
    on conflict (order_id, recipient_role) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function p47qa_20261227_0301.digzoom_enqueue_paid_notification() from public, anon, authenticated;
grant execute on function p47qa_20261227_0301.digzoom_enqueue_paid_notification() to service_role;
create trigger digzoom_paid_notification_enqueue after update of status on p47qa_20261227_0301.orders
for each row execute function p47qa_20261227_0301.digzoom_enqueue_paid_notification();

create function p47qa_20261227_0301.digzoom_claim_paid_notifications(batch_size integer default 5)
returns setof p47qa_20261227_0301.digzoom_paid_notification_outbox
language plpgsql security invoker set search_path = '' as $$
begin
  -- Bound retry window; never replay an ambiguous old provider request indefinitely.
  update p47qa_20261227_0301.digzoom_paid_notification_outbox
    set state = 'blocked', last_reason = 'retry_window_exhausted', lease_token = null, lease_until = null
    where state in ('pending','retry','sending') and
      (state <> 'sending' or lease_until <= now()) and
      (attempts >= 4 or created_at <= now() - interval '2 hours');
  return query
    with candidates as (
      select q.order_id, q.recipient_role
      from p47qa_20261227_0301.digzoom_paid_notification_outbox q
      where q.created_at > now() - interval '2 hours' and q.attempts < 4
        and ((q.state in ('pending','retry') and q.next_attempt_at <= now())
          or (q.state = 'sending' and q.lease_until <= now()))
      order by q.next_attempt_at, q.order_id, q.recipient_role
      limit greatest(0, least(coalesce(batch_size,0), 5))
      for update skip locked
    )
    update p47qa_20261227_0301.digzoom_paid_notification_outbox q
      set state = 'sending', attempts = q.attempts + 1,
          lease_token = gen_random_uuid(), lease_until = now() + interval '2 minutes'
      from candidates c where q.order_id = c.order_id and q.recipient_role = c.recipient_role
      returning q.*;
end;
$$;
revoke all on function p47qa_20261227_0301.digzoom_claim_paid_notifications(integer) from public, anon, authenticated;
grant execute on function p47qa_20261227_0301.digzoom_claim_paid_notifications(integer) to service_role;

set local role service_role;
do $assert$
declare n integer:=0; first_token uuid; next_token uuid; qcount integer;
begin
  if current_user<>'service_role' then raise exception 'role mismatch'; end if; n:=n+1;
  if not (select relrowsecurity and relforcerowsecurity from pg_class where oid='p47qa_20261227_0301.digzoom_paid_notification_outbox'::regclass) then raise exception 'RLS flags'; end if; n:=n+1;
  if has_table_privilege('anon','p47qa_20261227_0301.digzoom_paid_notification_outbox','select,insert,update') or has_table_privilege('authenticated','p47qa_20261227_0301.digzoom_paid_notification_outbox','select,insert,update') then raise exception 'ACL table'; end if; n:=n+1;
  if has_function_privilege('anon','p47qa_20261227_0301.digzoom_claim_paid_notifications(integer)','execute') or has_function_privilege('authenticated','p47qa_20261227_0301.digzoom_claim_paid_notifications(integer)','execute') then raise exception 'ACL RPC'; end if; n:=n+1;
  if not has_function_privilege('service_role','p47qa_20261227_0301.digzoom_claim_paid_notifications(integer)','execute') then raise exception 'service RPC'; end if; n:=n+1;
  if (select count(*) from p47qa_20261227_0301.digzoom_paid_notification_outbox)<>0 then raise exception 'backfill'; end if; n:=n+1;
  update p47qa_20261227_0301.orders set status='paid',paid_at=now() where id in ('optout','bad');
  if (select count(*) from p47qa_20261227_0301.digzoom_paid_notification_outbox)<>0 then raise exception 'optout/unpaid'; end if; n:=n+1;
  update p47qa_20261227_0301.orders set status='paid',paid_at=now() where id='ok';
  if (select count(*) from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='ok')<>2 then raise exception 'atomic enqueue'; end if; n:=n+1;
  if not exists(select 1 from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='ok' and recipient_role='customer' and customer_email='buyer@example.invalid' and checkout_session_id='cs_test_ok') or not exists(select 1 from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='ok' and recipient_role='owner' and customer_email is null) then raise exception 'role routing'; end if; n:=n+1;
  update p47qa_20261227_0301.orders set status='paid' where id='ok';
  if (select count(*) from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='ok')<>2 then raise exception 'duplicate'; end if; n:=n+1;
  begin
    update p47qa_20261227_0301.orders set status='paid',paid_at=now() where id='atomic';
    raise exception 'expected enqueue constraint failure missing';
  exception when check_violation or not_null_violation then null;
  end;
  if (select status from p47qa_20261227_0301.orders where id='atomic')<>'pending' or exists(select 1 from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='atomic') then raise exception 'rollback atomicity'; end if; n:=n+1;
  update p47qa_20261227_0301.orders set status='paid',paid_at=now() where id='free';
  if (select count(*) from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='free')<>2 then raise exception 'free paid enqueue'; end if; n:=n+1;
  select count(*) into qcount from p47qa_20261227_0301.digzoom_claim_paid_notifications(3);
  if qcount<>3 then raise exception 'claim bound'; end if; n:=n+1;
  select count(*) into qcount from p47qa_20261227_0301.digzoom_claim_paid_notifications(3);
  if qcount<>1 then raise exception 'lease exclusion'; end if; n:=n+1;
  if (select count(*) from p47qa_20261227_0301.digzoom_claim_paid_notifications(5))<>0 then raise exception 'repeated claim'; end if; n:=n+1;
  if (select count(distinct lease_token) from p47qa_20261227_0301.digzoom_paid_notification_outbox where state='sending' and attempts=1)<>4 then raise exception 'unique tokens'; end if; n:=n+1;
  select lease_token into first_token from p47qa_20261227_0301.digzoom_paid_notification_outbox where order_id='ok' and recipient_role='customer';
  update p47qa_20261227_0301.digzoom_paid_notification_outbox set lease_until=now()-interval '1 second' where order_id='ok' and recipient_role='customer';
  select lease_token into next_token from p47qa_20261227_0301.digzoom_claim_paid_notifications(3) where order_id='ok' and recipient_role='customer';
  if next_token is null or next_token=first_token then raise exception 'reclaim token'; end if; n:=n+1;
  update p47qa_20261227_0301.digzoom_paid_notification_outbox set state='accepted' where order_id='ok' and recipient_role='customer' and lease_token=first_token;
  get diagnostics qcount=row_count; if qcount<>0 then raise exception 'stale lease update'; end if; n:=n+1;
  update p47qa_20261227_0301.digzoom_paid_notification_outbox set attempts=4,lease_until=now()-interval '1 second' where order_id='ok' and recipient_role='customer';
  update p47qa_20261227_0301.digzoom_paid_notification_outbox set created_at=now()-interval '3 hours',lease_until=now()-interval '1 second' where order_id='free' and recipient_role='customer';
  if (select count(*) from p47qa_20261227_0301.digzoom_claim_paid_notifications(5))<>0 then raise exception 'exhausted claimed'; end if; n:=n+1;
  if (select count(*) from p47qa_20261227_0301.digzoom_paid_notification_outbox where state='blocked' and last_reason='retry_window_exhausted')<>2 then raise exception 'exhaustion status'; end if; n:=n+1;
  raise exception 'P47_ISOLATED_SQL_PASS assertions=% synthetic_orders=6 durable_writes=0 rollback_required=true',n;
end $assert$;
rollback;
