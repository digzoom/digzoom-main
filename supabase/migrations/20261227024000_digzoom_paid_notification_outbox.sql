-- QA candidate only. No backfill; only new, explicitly opted-in Stripe confirmations.
begin;
create table public.digzoom_paid_notification_outbox (
  order_id text not null references public.orders(id) on delete cascade,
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
alter table public.digzoom_paid_notification_outbox enable row level security;
alter table public.digzoom_paid_notification_outbox force row level security;
revoke all on public.digzoom_paid_notification_outbox from public, anon, authenticated;
grant select, insert, update on public.digzoom_paid_notification_outbox to service_role;
create index digzoom_paid_notification_due_idx on public.digzoom_paid_notification_outbox (next_attempt_at)
  where state in ('pending','retry','sending');

create function public.digzoom_enqueue_paid_notification() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.status::text = 'pending' and new.status::text = 'paid'
    and new.paid_at is not null and new.payment_method = 'stripe'
    and new.payment_payload->>'notification_outbox' = 'v1'
    and new.payment_payload->>'payment_status' in ('paid','no_payment_required')
    and nullif(new.payment_payload->>'checkout_session_id','') is not null then
    insert into public.digzoom_paid_notification_outbox
      (order_id, recipient_role, customer_email, checkout_session_id)
    values
      (new.id, 'owner', null, new.payment_payload->>'checkout_session_id'),
      (new.id, 'customer', new.customer_email, new.payment_payload->>'checkout_session_id')
    on conflict (order_id, recipient_role) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.digzoom_enqueue_paid_notification() from public, anon, authenticated;
grant execute on function public.digzoom_enqueue_paid_notification() to service_role;
create trigger digzoom_paid_notification_enqueue after update of status on public.orders
for each row execute function public.digzoom_enqueue_paid_notification();

create function public.digzoom_claim_paid_notifications(batch_size integer default 5)
returns setof public.digzoom_paid_notification_outbox
language plpgsql security invoker set search_path = '' as $$
begin
  -- Bound retry window; never replay an ambiguous old provider request indefinitely.
  update public.digzoom_paid_notification_outbox
    set state = 'blocked', last_reason = 'retry_window_exhausted', lease_token = null, lease_until = null
    where state in ('pending','retry','sending') and
      (state <> 'sending' or lease_until <= now()) and
      (attempts >= 4 or created_at <= now() - interval '2 hours');
  return query
    with candidates as (
      select q.order_id, q.recipient_role
      from public.digzoom_paid_notification_outbox q
      where q.created_at > now() - interval '2 hours' and q.attempts < 4
        and ((q.state in ('pending','retry') and q.next_attempt_at <= now())
          or (q.state = 'sending' and q.lease_until <= now()))
      order by q.next_attempt_at, q.order_id, q.recipient_role
      limit greatest(0, least(coalesce(batch_size,0), 5))
      for update skip locked
    )
    update public.digzoom_paid_notification_outbox q
      set state = 'sending', attempts = q.attempts + 1,
          lease_token = gen_random_uuid(), lease_until = now() + interval '2 minutes'
      from candidates c where q.order_id = c.order_id and q.recipient_role = c.recipient_role
      returning q.*;
end;
$$;
revoke all on function public.digzoom_claim_paid_notifications(integer) from public, anon, authenticated;
grant execute on function public.digzoom_claim_paid_notifications(integer) to service_role;
commit;
