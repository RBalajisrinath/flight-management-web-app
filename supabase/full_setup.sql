-- =============================================================================
-- SkyRoute — COMPLETE DATABASE SETUP (run once in Supabase SQL Editor)
-- =============================================================================
-- 1. Supabase Dashboard → SQL Editor → New query
-- 2. Paste this ENTIRE file → Run
-- 3. Authentication → Users → create: demo@skyroute.test / DemoPass123!
-- =============================================================================

-- ---------- CLEAN SLATE ----------
drop trigger if exists bookings_cancellation_guard on public.bookings;

drop function if exists public.enforce_cancellation_window() cascade;
drop function if exists public.reschedule_booking(uuid, uuid) cascade;
drop function if exists public.cancel_booking(uuid) cascade;
drop function if exists public.reserve_seat(uuid, uuid, numeric) cascade;
drop function if exists public.generate_pnr() cascade;

drop table if exists public.reschedules cascade;
drop table if exists public.passengers cascade;
drop table if exists public.bookings cascade;
drop table if exists public.seats cascade;
drop table if exists public.flights cascade;

drop type if exists booking_status cascade;
drop type if exists seat_class cascade;
drop type if exists flight_status cascade;

-- ---------- SCHEMA ----------
create extension if not exists "pgcrypto";

create type flight_status as enum ('scheduled', 'boarding', 'departed', 'cancelled');
create type seat_class as enum ('economy', 'business', 'first');
create type booking_status as enum ('confirmed', 'rescheduled', 'cancelled');

create table public.flights (
  id uuid primary key default gen_random_uuid(),
  flight_no text not null unique,
  origin text not null,
  destination text not null,
  departs_at timestamptz not null,
  arrives_at timestamptz not null,
  aircraft_type text not null default 'A320',
  status flight_status not null default 'scheduled',
  base_price numeric(10, 2) not null check (base_price >= 0),
  created_at timestamptz not null default now()
);

create table public.seats (
  id uuid primary key default gen_random_uuid(),
  flight_id uuid not null references public.flights (id) on delete cascade,
  seat_number text not null,
  class seat_class not null default 'economy',
  is_available boolean not null default true,
  extra_fee numeric(10, 2) not null default 0 check (extra_fee >= 0),
  unique (flight_id, seat_number)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  flight_id uuid not null references public.flights (id),
  seat_id uuid not null references public.seats (id),
  status booking_status not null default 'confirmed',
  booked_at timestamptz not null default now(),
  total_price numeric(10, 2) not null check (total_price >= 0),
  pnr_code text not null unique,
  unique (seat_id)
);

create table public.passengers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  full_name text not null,
  passport_no text not null,
  nationality text not null,
  dob date not null
);

create table public.reschedules (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  old_flight_id uuid not null references public.flights (id),
  new_flight_id uuid not null references public.flights (id),
  requested_at timestamptz not null default now(),
  fee_charged numeric(10, 2) not null default 0
);

create index idx_flights_route_date on public.flights (origin, destination, departs_at);
create index idx_seats_flight on public.seats (flight_id);
create index idx_bookings_user on public.bookings (user_id);

-- ---------- ROW LEVEL SECURITY ----------
alter table public.flights enable row level security;
alter table public.seats enable row level security;
alter table public.bookings enable row level security;
alter table public.passengers enable row level security;
alter table public.reschedules enable row level security;

create policy "flights_select_authenticated"
  on public.flights for select to authenticated using (true);

create policy "flights_select_anon"
  on public.flights for select to anon using (true);

create policy "seats_select_authenticated"
  on public.seats for select to authenticated using (true);

create policy "seats_select_anon"
  on public.seats for select to anon using (true);

create policy "bookings_select_own"
  on public.bookings for select to authenticated
  using (auth.uid() = user_id);

create policy "bookings_insert_own"
  on public.bookings for insert to authenticated
  with check (auth.uid() = user_id);

create policy "bookings_update_own"
  on public.bookings for update to authenticated
  using (auth.uid() = user_id);

create policy "passengers_select_own"
  on public.passengers for select to authenticated
  using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid()
    )
  );

create policy "passengers_insert_own"
  on public.passengers for insert to authenticated
  with check (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid()
    )
  );

create policy "reschedules_select_own"
  on public.reschedules for select to authenticated
  using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid()
    )
  );

create policy "reschedules_insert_own"
  on public.reschedules for insert to authenticated
  with check (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid()
    )
  );

-- ---------- FUNCTIONS & TRIGGERS ----------
create or replace function public.generate_pnr()
returns text language plpgsql as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..6 loop
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.reserve_seat(
  p_flight_id uuid,
  p_seat_id uuid,
  p_total_price numeric
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_seat public.seats%rowtype;
  v_booking public.bookings;
  v_pnr text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_seat
  from public.seats
  where id = p_seat_id and flight_id = p_flight_id
  for update;

  if not found then
    raise exception 'Seat not found for this flight';
  end if;

  if not v_seat.is_available then
    raise exception 'Seat already taken';
  end if;

  update public.seats set is_available = false where id = p_seat_id;

  v_pnr := public.generate_pnr();
  while exists (select 1 from public.bookings where pnr_code = v_pnr) loop
    v_pnr := public.generate_pnr();
  end loop;

  insert into public.bookings (user_id, flight_id, seat_id, total_price, pnr_code)
  values (v_user_id, p_flight_id, p_seat_id, p_total_price, v_pnr)
  returning * into v_booking;

  return v_booking;
end;
$$;

grant execute on function public.reserve_seat(uuid, uuid, numeric) to authenticated;

create or replace function public.cancel_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_departs_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select b.* into v_booking
  from public.bookings b
  where b.id = p_booking_id and b.user_id = v_user_id
  for update;

  if not found then
    raise exception 'Booking not found';
  end if;

  select f.departs_at into v_departs_at
  from public.flights f where f.id = v_booking.flight_id;

  if v_booking.status = 'cancelled' then
    raise exception 'Booking already cancelled';
  end if;

  if v_departs_at <= now() + interval '2 hours' then
    raise exception 'Cancellations within 2 hours of departure are not allowed';
  end if;

  update public.seats set is_available = true where id = v_booking.seat_id;

  update public.bookings set status = 'cancelled'
  where id = p_booking_id
  returning * into v_booking;

  return v_booking;
end;
$$;

grant execute on function public.cancel_booking(uuid) to authenticated;

create or replace function public.reschedule_booking(
  p_booking_id uuid,
  p_new_flight_id uuid
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_old_flight public.flights%rowtype;
  v_new_flight public.flights%rowtype;
  v_fee numeric(10, 2) := 0;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select b.* into v_booking
  from public.bookings b
  where b.id = p_booking_id and b.user_id = v_user_id and b.status = 'confirmed'
  for update;

  if not found then
    raise exception 'Active booking not found';
  end if;

  select * into v_old_flight from public.flights where id = v_booking.flight_id;
  select * into v_new_flight from public.flights where id = p_new_flight_id;

  if v_old_flight.origin <> v_new_flight.origin
     or v_old_flight.destination <> v_new_flight.destination then
    raise exception 'New flight must be on the same route';
  end if;

  if v_new_flight.base_price > v_old_flight.base_price then
    v_fee := v_new_flight.base_price - v_old_flight.base_price + 25;
  else
    v_fee := 25;
  end if;

  insert into public.reschedules (booking_id, old_flight_id, new_flight_id, fee_charged)
  values (p_booking_id, v_booking.flight_id, p_new_flight_id, v_fee);

  update public.bookings
  set flight_id = p_new_flight_id,
      status = 'rescheduled',
      total_price = total_price + v_fee
  where id = p_booking_id
  returning * into v_booking;

  return v_booking;
end;
$$;

grant execute on function public.reschedule_booking(uuid, uuid) to authenticated;

create or replace function public.enforce_cancellation_window()
returns trigger language plpgsql as $$
declare
  v_departs_at timestamptz;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    select departs_at into v_departs_at
    from public.flights where id = old.flight_id;

    if v_departs_at <= now() + interval '2 hours' then
      raise exception 'Cancellations within 2 hours of departure are not allowed';
    end if;
  end if;
  return new;
end;
$$;

create trigger bookings_cancellation_guard
  before update on public.bookings
  for each row
  execute function public.enforce_cancellation_window();

-- ---------- SEED: 8 flights, full seat maps ----------
insert into public.flights (flight_no, origin, destination, departs_at, arrives_at, aircraft_type, status, base_price) values
  ('SK101', 'DEL', 'BOM', date_trunc('day', now()) + interval '3 days' + interval '8 hours',  date_trunc('day', now()) + interval '3 days' + interval '10 hours 15 minutes', 'A320', 'scheduled', 89.00),
  ('SK102', 'DEL', 'BOM', date_trunc('day', now()) + interval '5 days' + interval '14 hours', date_trunc('day', now()) + interval '5 days' + interval '16 hours 10 minutes', 'B737', 'scheduled', 109.00),
  ('SK201', 'BOM', 'BLR', date_trunc('day', now()) + interval '3 days' + interval '10 hours', date_trunc('day', now()) + interval '3 days' + interval '11 hours 30 minutes', 'A320', 'scheduled', 79.00),
  ('SK202', 'BOM', 'BLR', date_trunc('day', now()) + interval '6 days' + interval '9 hours',  date_trunc('day', now()) + interval '6 days' + interval '10 hours 25 minutes', 'A321', 'scheduled', 99.00),
  ('SK301', 'BLR', 'HYD', date_trunc('day', now()) + interval '3 days' + interval '12 hours', date_trunc('day', now()) + interval '3 days' + interval '13 hours', 'ATR72', 'scheduled', 69.00),
  ('SK302', 'BLR', 'HYD', date_trunc('day', now()) + interval '7 days' + interval '11 hours', date_trunc('day', now()) + interval '7 days' + interval '12 hours 5 minutes', 'A320', 'scheduled', 74.00),
  ('SK401', 'HYD', 'DEL', date_trunc('day', now()) + interval '3 days' + interval '15 hours', date_trunc('day', now()) + interval '3 days' + interval '17 hours 5 minutes', 'A320', 'scheduled', 119.00),
  ('SK402', 'HYD', 'DEL', date_trunc('day', now()) + interval '8 days' + interval '7 hours',  date_trunc('day', now()) + interval '8 days' + interval '9 hours', 'B737', 'scheduled', 129.00);

do $$
declare
  f record;
  r int;
  c int;
  letters text[] := array['A','B','C','D'];
  seat_num text;
  fee numeric;
begin
  for f in select id from public.flights loop
    for c in 1..4 loop
      seat_num := '1' || letters[c];
      insert into public.seats (flight_id, seat_number, class, is_available, extra_fee)
      values (f.id, seat_num, 'first', true, 120);
    end loop;
    for r in 2..3 loop
      for c in 1..4 loop
        seat_num := r::text || letters[c];
        fee := case when letters[c] in ('A','D') then 45 else 35 end;
        insert into public.seats (flight_id, seat_number, class, is_available, extra_fee)
        values (f.id, seat_num, 'business', true, fee);
      end loop;
    end loop;
    for r in 4..9 loop
      for c in 1..4 loop
        seat_num := r::text || letters[c];
        fee := case when r <= 5 then 15 when letters[c] in ('A','D') then 12 else 0 end;
        insert into public.seats (flight_id, seat_number, class, is_available, extra_fee)
        values (f.id, seat_num, 'economy', true, fee);
      end loop;
    end loop;
  end loop;
end $$;

update public.seats s
set is_available = false
from public.flights f
where s.flight_id = f.id and f.flight_no = 'SK101'
  and s.seat_number in ('4A', '4B', '2C');

-- ---------- REALTIME (live seat map) ----------
do $$
begin
  alter publication supabase_realtime add table public.seats;
exception
  when duplicate_object then null;
end $$;

-- ---------- VERIFY ----------
select flight_no, origin, destination,
       departs_at::date as depart_date,
       status
from public.flights
order by departs_at;

select count(*) as seat_count from public.seats;
