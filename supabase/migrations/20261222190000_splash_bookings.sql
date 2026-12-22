-- Splash bookings and their payment lifecycle.
--
-- Booking states:  unpaid -> payment_pending -> paid | failed | expired
--   failed is retryable (back to payment_pending); paid is final.
-- Attempt states:  pending -> succeeded | failed | expired   (one trip to MyFatoorah)
-- Every status change is written to booking_events.
--
-- The tables live in a private "splash" schema that the Supabase API does not expose.
-- The app's server reaches them only through the public.splash_* functions below,
-- which only the service role (the server's secret key) may run.

create schema if not exists splash;
revoke all on schema splash from public, anon, authenticated;

-- ---------------------------------------------------------------- tables

create table splash.bookings (
  id               uuid primary key default gen_random_uuid(),
  ref              text not null unique check (ref ~ '^SPL-[0-9]{5}$'),
  status           text not null default 'unpaid'
                   check (status in ('unpaid', 'payment_pending', 'paid', 'failed', 'expired')),
  season_id        text not null,
  period_id        text not null,
  shift_id         text not null,
  child_count      int  not null check (child_count between 1 and 6),
  amount           numeric(10, 3) not null check (amount > 0),   -- worked out by the server, never the browser
  currency         text not null default 'KWD',
  discount_pct     int  not null default 0 check (discount_pct between 0 and 100),
  hold_expires_at  timestamptz not null,                          -- spot is held until then
  paid_at          timestamptz,
  paid_attempt_id  uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint paid_has_time check ((status = 'paid') = (paid_at is not null))
);

create table splash.booking_children (
  booking_id  uuid not null references splash.bookings (id) on delete cascade,
  position    int  not null check (position between 1 and 6),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  group_id    text not null,
  primary key (booking_id, position)
);

create table splash.payment_attempts (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null references splash.bookings (id) on delete cascade,
  status          text not null default 'pending'
                  check (status in ('pending', 'succeeded', 'failed', 'expired')),
  method          text not null check (method in ('knet', 'card', 'applepay')),
  amount          numeric(10, 3) not null check (amount > 0),     -- what we asked MyFatoorah to charge
  currency        text not null default 'KWD',
  invoice_id      text unique,                                     -- MyFatoorah InvoiceId
  payment_id      text,                                            -- latest MyFatoorah PaymentId
  payment_url     text,
  expires_at      timestamptz not null,
  gateway_status  text,                                            -- last status MyFatoorah reported
  failure_reason  text,
  card_last4      text check (card_last4 ~ '^[0-9]{4}$'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- One open trip to MyFatoorah per booking: stops double charges from double taps or two tabs.
create unique index payment_attempts_one_pending on splash.payment_attempts (booking_id) where status = 'pending';
create index payment_attempts_payment_id on splash.payment_attempts (payment_id);
create index payment_attempts_booking on splash.payment_attempts (booking_id);

alter table splash.bookings
  add constraint bookings_paid_attempt_fk foreign key (paid_attempt_id) references splash.payment_attempts (id);

create table splash.booking_events (
  id           bigint generated always as identity primary key,
  booking_id   uuid not null references splash.bookings (id) on delete cascade,
  attempt_id   uuid references splash.payment_attempts (id),
  event        text not null,     -- booking_created, payment_started, payment_confirmed, payment_failed,
                                  -- hold_expired, late_payment, duplicate_payment, amount_mismatch, ...
  from_status  text,
  to_status    text,
  source       text,              -- app, redirect, webhook, reconcile
  detail       jsonb not null default '{}',
  created_at   timestamptz not null default now()
);
create index booking_events_booking on splash.booking_events (booking_id, created_at);
create index booking_events_attempt on splash.booking_events (attempt_id);
create index bookings_open on splash.bookings (hold_expires_at) where status in ('unpaid', 'payment_pending', 'failed');

alter table splash.bookings         enable row level security;
alter table splash.booking_children enable row level security;
alter table splash.payment_attempts enable row level security;
alter table splash.booking_events   enable row level security;
revoke all on all tables in schema splash from public, anon, authenticated;

-- ---------------------------------------------------------------- helpers (private)

create or replace function splash.log(
  p_booking uuid, p_attempt uuid, p_event text, p_from text, p_to text, p_source text, p_detail jsonb default '{}'
) returns void language sql set search_path = '' as $$
  insert into splash.booking_events (booking_id, attempt_id, event, from_status, to_status, source, detail)
  values (p_booking, p_attempt, p_event, p_from, p_to, p_source, coalesce(p_detail, '{}'));
$$;

-- What the app is allowed to show about a booking.
create or replace function splash.summary(p_booking uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'ref', b.ref, 'status', b.status,
    'seasonId', b.season_id, 'periodId', b.period_id, 'shiftId', b.shift_id,
    'amount', b.amount, 'currency', b.currency, 'discountPct', b.discount_pct,
    'holdExpiresAt', b.hold_expires_at, 'paidAt', b.paid_at, 'createdAt', b.created_at,
    'method', a.method, 'last4', a.card_last4,
    'children', coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'groupId', c.group_id) order by c.position)
                          from splash.booking_children c where c.booking_id = b.id), '[]'::jsonb))
  from splash.bookings b
  left join splash.payment_attempts a on a.id = coalesce(
    b.paid_attempt_id,
    (select x.id from splash.payment_attempts x where x.booking_id = b.id order by x.created_at desc limit 1))
  where b.id = p_booking;
$$;

-- ---------------------------------------------------------------- server API (service role only)

-- Event: booking_created  (-> unpaid). Amount comes from the server's own price table.
create or replace function public.splash_create_booking(
  p_season text, p_period text, p_shift text, p_children jsonb,
  p_amount numeric, p_discount_pct int, p_hold_minutes int default 30
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_ref text;
  v_n int := jsonb_array_length(p_children);
begin
  if v_n < 1 or v_n > 6 then
    raise exception 'A booking needs 1 to 6 children' using errcode = '22023';
  end if;
  loop
    v_ref := 'SPL-' || (10000 + floor(random() * 90000))::int;
    begin
      insert into splash.bookings (ref, season_id, period_id, shift_id, child_count, amount, discount_pct, hold_expires_at)
      values (v_ref, p_season, p_period, p_shift, v_n, p_amount, p_discount_pct,
              now() + make_interval(mins => greatest(5, least(p_hold_minutes, 120))))
      returning id into v_id;
      exit;
    exception when unique_violation then
      -- that reference is taken: try another
    end;
  end loop;

  insert into splash.booking_children (booking_id, position, name, group_id)
  select v_id, t.ord::int, btrim(t.c ->> 'name'), t.c ->> 'groupId'
  from jsonb_array_elements(p_children) with ordinality as t (c, ord);

  perform splash.log(v_id, null, 'booking_created', null, 'unpaid', 'app');
  return splash.summary(v_id);
end;
$$;

-- Event: payment_started  (unpaid | failed -> payment_pending).
-- Reuses an open attempt for the same method instead of opening a second invoice.
create or replace function public.splash_begin_payment(p_booking uuid, p_method text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b splash.bookings;
  a splash.payment_attempts;
begin
  select * into b from splash.bookings where id = p_booking for update;
  if not found then return jsonb_build_object('outcome', 'not_found'); end if;
  if b.status = 'paid' then return jsonb_build_object('outcome', 'already_paid', 'booking', splash.summary(b.id)); end if;
  if b.status = 'expired' or b.hold_expires_at <= now() then return jsonb_build_object('outcome', 'expired'); end if;

  select * into a from splash.payment_attempts where booking_id = b.id and status = 'pending' for update;
  if found then
    if a.payment_url is not null and a.method = p_method and a.expires_at > now() then
      return jsonb_build_object('outcome', 'reuse', 'attemptId', a.id, 'paymentUrl', a.payment_url, 'ref', b.ref);
    end if;
    -- Other method chosen, or the invoice was never handed out: close it. If it somehow gets
    -- paid later, splash_record_result still records the money (as a duplicate to refund).
    update splash.payment_attempts set status = 'failed', failure_reason = 'replaced', updated_at = now() where id = a.id;
    perform splash.log(b.id, a.id, 'attempt_replaced', b.status, b.status, 'app');
  end if;

  insert into splash.payment_attempts (booking_id, method, amount, currency, expires_at)
  values (b.id, p_method, b.amount, b.currency, b.hold_expires_at)
  returning * into a;

  update splash.bookings set status = 'payment_pending', updated_at = now() where id = b.id;
  perform splash.log(b.id, a.id, 'payment_started', b.status, 'payment_pending', 'app', jsonb_build_object('method', p_method));

  return jsonb_build_object('outcome', 'new', 'attemptId', a.id, 'ref', b.ref,
                            'amount', a.amount, 'currency', a.currency, 'expiresAt', a.expires_at);
end;
$$;

-- MyFatoorah created the invoice: remember it so the redirect and the webhook can find this attempt.
create or replace function public.splash_attach_invoice(p_attempt uuid, p_invoice_id text, p_payment_url text)
returns void language sql security definer set search_path = '' as $$
  update splash.payment_attempts
  set invoice_id = p_invoice_id, payment_url = p_payment_url, updated_at = now()
  where id = p_attempt and status = 'pending';
$$;

-- Creating the invoice failed, so the parent never got a page to pay on. Safe to call it failed.
create or replace function public.splash_attempt_error(p_attempt uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare a splash.payment_attempts;
begin
  update splash.payment_attempts set status = 'failed', failure_reason = left(p_reason, 300), updated_at = now()
  where id = p_attempt and status = 'pending' and payment_url is null
  returning * into a;
  if found then
    update splash.bookings set status = 'failed', updated_at = now() where id = a.booking_id and status = 'payment_pending';
    if found then perform splash.log(a.booking_id, a.id, 'payment_failed', 'payment_pending', 'failed', 'app',
                                     jsonb_build_object('reason', p_reason)); end if;
  end if;
end;
$$;

-- What MyFatoorah says happened (already fetched from its API by the server, never taken from the browser).
-- Events: payment_confirmed, late_payment, duplicate_payment, amount_mismatch, payment_failed.
-- Safe to run any number of times, from the redirect, the webhook and the reconcile job.
create or replace function public.splash_record_result(
  p_invoice_id text, p_payment_id text, p_invoice_status text, p_tx_status text,
  p_amount numeric, p_currency text, p_last4 text, p_reason text, p_source text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a splash.payment_attempts;
  b splash.bookings;
  v_paid boolean := upper(coalesce(p_invoice_status, '')) = 'PAID' and upper(coalesce(p_tx_status, '')) = 'SUCCESS';
  v_failed boolean := upper(coalesce(p_tx_status, '')) in ('FAILED', 'CANCELED', 'CANCELLED');
  v_last4 text := case when p_last4 ~ '^[0-9]{4}$' then p_last4 end;
begin
  select * into a from splash.payment_attempts where invoice_id = p_invoice_id for update;
  if not found then return jsonb_build_object('outcome', 'unknown_invoice'); end if;
  select * into b from splash.bookings where id = a.booking_id for update;

  update splash.payment_attempts
  set gateway_status = coalesce(p_tx_status, p_invoice_status), payment_id = coalesce(p_payment_id, payment_id),
      updated_at = now()
  where id = a.id;

  if v_paid then
    -- Money was taken. Check it is what we asked for before calling the booking paid.
    if p_amount is null or p_amount <> a.amount or upper(coalesce(p_currency, '')) not in (a.currency, 'KD') then
      if not exists (select 1 from splash.booking_events e where e.attempt_id = a.id and e.event = 'amount_mismatch') then
        perform splash.log(b.id, a.id, 'amount_mismatch', b.status, b.status, p_source,
                           jsonb_build_object('paid', p_amount, 'currency', p_currency, 'expected', a.amount));
      end if;
      update splash.payment_attempts set failure_reason = 'amount_mismatch' where id = a.id;
      return jsonb_build_object('outcome', 'amount_mismatch', 'booking', splash.summary(b.id));
    end if;

    update splash.payment_attempts set status = 'succeeded', card_last4 = coalesce(v_last4, card_last4), failure_reason = null
    where id = a.id;

    if b.status = 'paid' then
      if b.paid_attempt_id is distinct from a.id
         and not exists (select 1 from splash.booking_events e where e.attempt_id = a.id and e.event = 'duplicate_payment') then
        perform splash.log(b.id, a.id, 'duplicate_payment', 'paid', 'paid', p_source,
                           jsonb_build_object('refund', a.amount, 'invoiceId', p_invoice_id));
      end if;
      return jsonb_build_object('outcome', case when b.paid_attempt_id = a.id then 'paid' else 'duplicate_payment' end,
                                'booking', splash.summary(b.id));
    end if;

    update splash.bookings set status = 'paid', paid_at = now(), paid_attempt_id = a.id, updated_at = now() where id = b.id;
    perform splash.log(b.id, a.id, case when b.status = 'expired' then 'late_payment' else 'payment_confirmed' end,
                       b.status, 'paid', p_source, jsonb_build_object('amount', p_amount, 'paymentId', p_payment_id));
    return jsonb_build_object('outcome', 'paid', 'booking', splash.summary(b.id));
  end if;

  if v_failed then
    if a.status = 'pending' then
      update splash.payment_attempts set status = 'failed', failure_reason = left(coalesce(p_reason, p_tx_status), 300)
      where id = a.id;
      if b.status = 'payment_pending' then
        update splash.bookings set status = 'failed', updated_at = now() where id = b.id;
        perform splash.log(b.id, a.id, 'payment_failed', 'payment_pending', 'failed', p_source,
                           jsonb_build_object('reason', p_reason));
      end if;
    end if;
    return jsonb_build_object('outcome', 'failed', 'reason', p_reason, 'booking', splash.summary(b.id));
  end if;

  -- In progress or unclear: change nothing, check again later.
  return jsonb_build_object('outcome', 'pending', 'booking', splash.summary(b.id));
end;
$$;

-- Open attempts the reconcile job should ask MyFatoorah about (parent may have paid and closed the tab).
create or replace function public.splash_attempts_to_check(p_older_than_minutes int default 5, p_limit int default 50)
returns table (attempt_id uuid, invoice_id text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.invoice_id
  from splash.payment_attempts a
  where a.status = 'pending' and a.invoice_id is not null
    and a.created_at < now() - make_interval(mins => p_older_than_minutes)
  order by a.updated_at
  limit p_limit;
$$;

-- Event: hold_expired  (unpaid | failed | payment_pending -> expired).
-- A pending booking only expires once its open attempt was checked with MyFatoorah after the deadline.
create or replace function public.splash_expire_due()
returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select b.id, b.status from splash.bookings b
    where b.status in ('unpaid', 'failed', 'payment_pending') and b.hold_expires_at <= now()
      and not exists (
        select 1 from splash.payment_attempts a
        where a.booking_id = b.id and a.status = 'pending'
          and a.invoice_id is not null and a.updated_at <= b.hold_expires_at)
    for update skip locked
  loop
    update splash.payment_attempts set status = 'expired', updated_at = now() where booking_id = r.id and status = 'pending';
    update splash.bookings set status = 'expired', updated_at = now() where id = r.id;
    perform splash.log(r.id, null, 'hold_expired', r.status, 'expired', 'reconcile');
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.splash_get_booking(p_booking uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select splash.summary(p_booking);
$$;

-- Only the app's server (service role) may call these.
do $$
declare f text;
begin
  foreach f in array array[
    'public.splash_create_booking(text, text, text, jsonb, numeric, int, int)',
    'public.splash_begin_payment(uuid, text)',
    'public.splash_attach_invoice(uuid, text, text)',
    'public.splash_attempt_error(uuid, text)',
    'public.splash_record_result(text, text, text, text, numeric, text, text, text, text)',
    'public.splash_attempts_to_check(int, int)',
    'public.splash_expire_due()',
    'public.splash_get_booking(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

revoke all on all functions in schema splash from public, anon, authenticated;
