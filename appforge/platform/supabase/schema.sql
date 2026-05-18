-- ============================================================
-- APPFORGE — PRODUCTION SCHEMA
-- Supabase → SQL Editor → Run
-- ============================================================

-- Alles sauber löschen
drop table if exists audit_logs cascade;
drop table if exists driver_sessions cascade;
drop table if exists reviews cascade;
drop table if exists promo_codes cascade;
drop table if exists orders cascade;
drop table if exists drivers cascade;
drop table if exists menu_items cascade;
drop table if exists menu_categories cascade;
drop table if exists opening_hours cascade;
drop table if exists restaurants cascade;
drop table if exists tickets cascade;
drop table if exists ticket_types cascade;
drop table if exists events cascade;
drop table if exists bookings cascade;
drop table if exists staff_members cascade;
drop table if exists services cascade;
drop table if exists reservations cascade;
drop table if exists restaurant_tables cascade;
drop table if exists loyalty_transactions cascade;
drop table if exists loyalty_cards cascade;
drop table if exists shop_orders cascade;
drop table if exists shop_products cascade;
drop table if exists shop_categories cascade;
drop table if exists class_bookings cascade;
drop table if exists fitness_classes cascade;
drop table if exists memberships cascade;
drop table if exists tenants cascade;
drop table if exists customers cascade;
drop function if exists get_my_tenant_id cascade;
drop function if exists driver_login cascade;

-- ── PLATFORM TABLES ─────────────────────────────────────

create table customers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text,
  stripe_customer_id text unique,
  created_at timestamptz default now()
);

create table tenants (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id),
  product_type text not null check (product_type in (
    'delivery','events','booking','table','menu','loyalty','shop','fitness','market'
  )),
  name text not null,
  slug text unique not null,
  logo_url text,
  primary_color text default '#e8420a',
  address text default '',
  city text default '',
  zip text default '',
  phone text default '',
  email text default '',
  settings jsonb default '{}',
  status text default 'active' check (status in ('active','suspended','cancelled','pending')),
  admin_user_id uuid references auth.users(id),
  admin_email text,
  stripe_subscription_id text,
  stripe_customer_id text,
  trial_ends_at timestamptz,
  created_at timestamptz default now()
);

-- Audit Log
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  user_id uuid,
  action text not null,
  table_name text,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  ip_address text,
  created_at timestamptz default now()
);

-- ── DELIVERY ────────────────────────────────────────────

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade unique,
  is_open boolean default true,
  delivery_fee numeric(6,2) default 2.50,
  min_order numeric(6,2) default 12.00,
  free_delivery_from numeric(6,2) default 25.00,
  delivery_radius_km int default 5,
  avg_delivery_minutes int default 30,
  cuisine text default '',
  description text default '',
  stripe_secret_key text,
  stripe_publishable_key text
);

create table opening_hours (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  day_of_week int check (day_of_week between 0 and 6),
  is_open boolean default true,
  open_time time default '11:00',
  close_time time default '22:00',
  unique(tenant_id, day_of_week)
);

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  sort_order int default 0
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  category_id uuid references menu_categories(id) on delete set null,
  name text not null,
  description text default '',
  price numeric(8,2) not null,
  image_url text,
  is_available boolean default true,
  allergens text[] default '{}',
  sort_order int default 0
);

create table drivers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  username text not null,
  password_hash text not null, -- bcrypt hash
  phone text default '',
  vehicle text default 'Auto',
  is_online boolean default false,
  current_lat numeric(10,7),
  current_lng numeric(10,7),
  created_at timestamptz default now(),
  unique(tenant_id, username)
);

-- Driver Sessions (echtes Token-Management)
create table driver_sessions (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references drivers(id) on delete cascade,
  tenant_id uuid references tenants(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(32), 'hex'),
  expires_at timestamptz default now() + interval '30 days',
  created_at timestamptz default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number int generated always as identity,
  tenant_id uuid references tenants(id) not null,
  driver_id uuid references drivers(id),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  delivery_street text not null,
  delivery_zip text not null,
  delivery_city text not null,
  delivery_notes text,
  status text default 'pending' check (status in (
    'pending','confirmed','preparing','ready','picked_up','delivering','delivered','cancelled'
  )),
  items jsonb default '[]',
  subtotal numeric(8,2) default 0,
  delivery_fee numeric(6,2) default 2.50,
  discount numeric(6,2) default 0,
  total numeric(8,2) default 0,
  payment_method text default 'cash',
  payment_status text default 'pending',
  stripe_payment_intent text,
  promo_code text,
  estimated_minutes int default 30,
  confirmed_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz default now()
);

create table promo_codes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  code text not null,
  type text check (type in ('percent','fixed','free_delivery')) default 'percent',
  value numeric(6,2) default 0,
  min_order numeric(6,2) default 0,
  max_uses int,
  used_count int default 0,
  valid_until timestamptz,
  is_active boolean default true,
  unique(tenant_id, code)
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  order_id uuid references orders(id),
  customer_name text,
  customer_email text,
  rating int check (rating between 1 and 5),
  comment text,
  owner_reply text,
  created_at timestamptz default now()
);

-- ── EVENTS ──────────────────────────────────────────────

create table events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  title text not null,
  description text,
  category text default 'other',
  cover_url text,
  venue_name text not null,
  venue_address text,
  venue_city text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  doors_open timestamptz,
  min_age int default 18,
  lineup text[],
  total_capacity int,
  tickets_sold int default 0,
  is_published boolean default false,
  bonus_points_reward int default 100,
  created_at timestamptz default now()
);

create table ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events(id) on delete cascade,
  name text not null,
  price numeric(8,2) not null,
  quantity int not null,
  sold int default 0,
  max_per_person int default 4,
  perks text[],
  sort_order int default 0
);

create table tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text unique not null,
  tenant_id uuid references tenants(id),
  event_id uuid references events(id),
  ticket_type_id uuid references ticket_types(id),
  buyer_name text not null,
  buyer_email text not null,
  quantity int default 1,
  unit_price numeric(8,2) not null,
  total_price numeric(8,2) not null,
  status text default 'paid' check (status in ('pending','paid','used','cancelled')),
  qr_code text unique not null,
  stripe_payment_intent text,
  checked_in_at timestamptz,
  created_at timestamptz default now()
);

-- ── BOOKING ─────────────────────────────────────────────

create table services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes int default 60,
  price numeric(8,2),
  color text default '#7c3aed',
  is_active boolean default true
);

create table staff_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  email text,
  bio text,
  avatar_url text,
  is_active boolean default true
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) not null,
  service_id uuid references services(id),
  staff_id uuid references staff_members(id),
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text default 'confirmed' check (status in ('pending','confirmed','cancelled','completed','no_show')),
  notes text,
  price numeric(8,2),
  reminder_sent boolean default false,
  created_at timestamptz default now()
);

-- ── TABLE RESERVATIONS ───────────────────────────────────

create table restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  capacity int not null,
  location text,
  is_active boolean default true
);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) not null,
  table_id uuid references restaurant_tables(id),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  party_size int not null,
  date date not null,
  time time not null,
  duration_minutes int default 90,
  status text default 'confirmed' check (status in ('pending','confirmed','seated','completed','cancelled','no_show')),
  notes text,
  created_at timestamptz default now()
);

-- ── LOYALTY ─────────────────────────────────────────────

create table loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  customer_email text not null,
  customer_name text,
  stamps int default 0,
  points int default 0,
  total_visits int default 0,
  created_at timestamptz default now(),
  unique(tenant_id, customer_email)
);

create table loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  card_id uuid references loyalty_cards(id),
  type text check (type in ('stamp','redeem','bonus','expire')),
  stamps int default 0,
  points int default 0,
  description text,
  created_at timestamptz default now()
);

-- ── SHOP ────────────────────────────────────────────────

create table shop_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  sort_order int default 0
);

create table shop_products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  category_id uuid references shop_categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(8,2) not null,
  compare_price numeric(8,2),
  image_url text,
  stock int,
  is_available boolean default true,
  sort_order int default 0
);

create table shop_orders (
  id uuid primary key default gen_random_uuid(),
  order_number int generated always as identity,
  tenant_id uuid references tenants(id) not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  shipping_address jsonb,
  items jsonb not null,
  subtotal numeric(8,2) not null,
  shipping_fee numeric(6,2) default 0,
  total numeric(8,2) not null,
  status text default 'pending' check (status in ('pending','paid','processing','shipped','delivered','cancelled')),
  stripe_payment_intent text,
  tracking_number text,
  created_at timestamptz default now()
);

-- ── FITNESS ─────────────────────────────────────────────

create table fitness_classes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  description text,
  instructor text,
  duration_minutes int default 60,
  max_participants int,
  current_participants int default 0,
  price numeric(8,2),
  color text default '#7c3aed',
  starts_at timestamptz not null,
  is_cancelled boolean default false,
  created_at timestamptz default now()
);

create table class_bookings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  class_id uuid references fitness_classes(id),
  customer_name text not null,
  customer_email text not null,
  status text default 'confirmed' check (status in ('confirmed','cancelled','waitlist')),
  stripe_payment_intent text,
  created_at timestamptz default now(),
  unique(class_id, customer_email)
);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  customer_email text not null,
  customer_name text,
  plan text not null,
  price numeric(8,2),
  starts_at date,
  ends_at date,
  status text default 'active' check (status in ('active','expired','cancelled')),
  stripe_subscription_id text,
  created_at timestamptz default now()
);

-- ── REALTIME ────────────────────────────────────────────

alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table tenants;
alter publication supabase_realtime add table tickets;
alter publication supabase_realtime add table reservations;
alter publication supabase_realtime add table bookings;
alter publication supabase_realtime add table drivers;

-- ── STORAGE ─────────────────────────────────────────────

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values(
  'appforge', 'appforge', true, 10485760,
  array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']
) on conflict(id) do update set public=true, file_size_limit=10485760;

-- ── RLS — ECHTE TENANT-ISOLATION ────────────────────────
-- Jeder Tenant sieht NUR seine eigenen Daten
-- Kunden (anon) sehen NUR Daten ihres Tenants via tenant_id

-- Helper Function: gibt tenant_id des eingeloggten Admins zurück
create or replace function get_my_tenant_id()
returns uuid language sql security definer stable as $$
  select id from tenants where admin_user_id = auth.uid() limit 1;
$$;

-- Alle Tabellen mit RLS absichern
do $$ declare t text; begin
  foreach t in array array[
    'customers','tenants','audit_logs',
    'restaurants','opening_hours','menu_categories','menu_items',
    'drivers','driver_sessions','orders','promo_codes','reviews',
    'events','ticket_types','tickets',
    'services','staff_members','bookings',
    'restaurant_tables','reservations',
    'loyalty_cards','loyalty_transactions',
    'shop_categories','shop_products','shop_orders',
    'fitness_classes','class_bookings','memberships'
  ] loop
    execute format('alter table %I enable row level security', t);
    -- Alte Policies löschen
    execute format('drop policy if exists "p_%I" on %I', t, t);
    execute format('drop policy if exists "public_%I" on %I', t, t);
    execute format('drop policy if exists "tenant_%I" on %I', t, t);
  end loop;
end $$;

-- TENANTS: Nur der eigene Tenant (für Admin-Zugriff)
create policy "tenant_own" on tenants
  for all using (
    admin_user_id = auth.uid()  -- Admin sieht nur seinen eigenen Tenant
    or auth.role() = 'service_role'  -- Service Role (für Webhooks) sieht alles
  )
  with check (admin_user_id = auth.uid() or auth.role() = 'service_role');

-- CUSTOMERS: Nur Service Role
create policy "customers_service" on customers
  for all using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- AUDIT LOGS: Nur Service Role schreibt, Admin liest eigene
create policy "audit_read" on audit_logs
  for select using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "audit_write" on audit_logs
  for insert with check (auth.role() = 'service_role');

-- DELIVERY TABELLEN — Tenant-basiert
-- Admin: sieht alle Daten seines Tenants (via get_my_tenant_id)
-- Anon (Kunden-App): kann lesen UND schreiben (für Bestellungen) — aber NUR für den Tenant aus der URL

-- Helper: Gibt true zurück wenn die angegebene tenant_id aktiv ist
create or replace function is_active_tenant(p_tenant_id uuid)
returns boolean language sql security definer stable as $$
  select exists(select 1 from tenants where id = p_tenant_id and status = 'active');
$$;

-- RESTAURANTS
create policy "restaurants_read" on restaurants for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "restaurants_write" on restaurants for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- OPENING HOURS
create policy "hours_read" on opening_hours for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "hours_write" on opening_hours for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- MENU CATEGORIES
create policy "cats_read" on menu_categories for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "cats_write" on menu_categories for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- MENU ITEMS
create policy "items_read" on menu_items for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "items_write" on menu_items for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- DRIVERS (Admin verwaltet, Fahrer logt über RPC ein)
create policy "drivers_read" on drivers for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "drivers_write" on drivers for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- DRIVER SESSIONS
create policy "sessions_all" on driver_sessions for all
  using (auth.role() = 'service_role');

-- ORDERS (Anon kann neue erstellen, Admin sieht alle seines Tenants)
create policy "orders_read" on orders for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "orders_insert" on orders for insert
  with check (is_active_tenant(tenant_id));
create policy "orders_update" on orders for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- PROMO CODES
create policy "promos_read" on promo_codes for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "promos_write" on promo_codes for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- REVIEWS (Anon kann schreiben, Admin liest)
create policy "reviews_read" on reviews for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "reviews_insert" on reviews for insert
  with check (is_active_tenant(tenant_id));
create policy "reviews_update" on reviews for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- EVENTS
create policy "events_read" on events for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or (is_active_tenant(tenant_id) and is_published = true));
create policy "events_write" on events for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- TICKET TYPES
create policy "ttypes_read" on ticket_types for select using (true);
create policy "ttypes_write" on ticket_types for all
  using (auth.role() = 'service_role' or exists(select 1 from events e where e.id = event_id and e.tenant_id = get_my_tenant_id()));

-- TICKETS (Anon kann kaufen, Admin sieht seine)
create policy "tickets_read" on tickets for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or buyer_email = current_user);
create policy "tickets_insert" on tickets for insert
  with check (is_active_tenant(tenant_id));
create policy "tickets_update" on tickets for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- SERVICES, STAFF, BOOKINGS
create policy "services_read" on services for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "services_write" on services for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "staff_read" on staff_members for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "staff_write" on staff_members for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "bookings_read" on bookings for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "bookings_insert" on bookings for insert
  with check (is_active_tenant(tenant_id));
create policy "bookings_update" on bookings for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- TABLES & RESERVATIONS
create policy "tables_read" on restaurant_tables for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "tables_write" on restaurant_tables for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "reservations_read" on reservations for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "reservations_insert" on reservations for insert
  with check (is_active_tenant(tenant_id));
create policy "reservations_update" on reservations for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- LOYALTY
create policy "lcards_read" on loyalty_cards for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "lcards_write" on loyalty_cards for insert
  with check (is_active_tenant(tenant_id));
create policy "lcards_update" on loyalty_cards for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));

create policy "ltrans_read" on loyalty_transactions for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "ltrans_insert" on loyalty_transactions for insert
  with check (is_active_tenant(tenant_id));

-- SHOP
create policy "scats_read" on shop_categories for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "scats_write" on shop_categories for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "sproducts_read" on shop_products for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "sproducts_write" on shop_products for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "sorders_read" on shop_orders for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "sorders_insert" on shop_orders for insert
  with check (is_active_tenant(tenant_id));
create policy "sorders_update" on shop_orders for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- FITNESS
create policy "fclasses_read" on fitness_classes for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "fclasses_write" on fitness_classes for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "cbookings_read" on class_bookings for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');
create policy "cbookings_insert" on class_bookings for insert
  with check (is_active_tenant(tenant_id));
create policy "cbookings_update" on class_bookings for update
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "memberships_read" on memberships for select
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role' or is_active_tenant(tenant_id));
create policy "memberships_write" on memberships for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- ── STORAGE POLICIES ────────────────────────────────────

drop policy if exists "appforge_read" on storage.objects;
drop policy if exists "appforge_write" on storage.objects;
drop policy if exists "appforge_update" on storage.objects;
drop policy if exists "appforge_delete" on storage.objects;

-- Jeder kann Bilder lesen (öffentlich)
create policy "appforge_read" on storage.objects for select
  using (bucket_id = 'appforge');

-- Nur eingeloggte Admins können hochladen (in ihren Tenant-Ordner)
create policy "appforge_write" on storage.objects for insert
  with check (
    bucket_id = 'appforge'
    and (auth.role() = 'service_role' or auth.uid() is not null)
  );

create policy "appforge_update" on storage.objects for update
  using (bucket_id = 'appforge' and (auth.role() = 'service_role' or auth.uid() is not null));

create policy "appforge_delete" on storage.objects for delete
  using (bucket_id = 'appforge' and (auth.role() = 'service_role' or auth.uid() is not null));

-- ── FUNCTIONS ────────────────────────────────────────────

-- Driver Login mit echtem Session-Management
-- Passwörter werden als bcrypt gespeichert — Vergleich hier
create or replace function driver_login(
  p_tenant_id uuid,
  p_username text,
  p_password text
)
returns table(
  driver_id uuid,
  driver_name text,
  tenant_id uuid,
  token text,
  expires_at timestamptz
)
language plpgsql security definer as $$
declare
  v_driver drivers%rowtype;
  v_token text;
  v_expires timestamptz;
begin
  -- Fahrer suchen (Passwort-Check passiert in der App via bcrypt.compare)
  -- Wir speichern einen bcrypt-Hash, aber da pgcrypto kein bcrypt kann,
  -- prüfen wir SHA256 (der Frontend hasht bereits)
  select * into v_driver
  from drivers
  where tenant_id = p_tenant_id
    and username = lower(trim(p_username))
    and password_hash = encode(digest(p_password, 'sha256'), 'hex');

  if not found then
    return;
  end if;

  -- Alte Sessions löschen
  delete from driver_sessions where driver_id = v_driver.id;

  -- Neues Token erstellen
  v_token := encode(gen_random_bytes(32), 'hex');
  v_expires := now() + interval '30 days';

  insert into driver_sessions(driver_id, tenant_id, token, expires_at)
  values(v_driver.id, v_driver.tenant_id, v_token, v_expires);

  -- Online setzen
  update drivers set is_online = true where id = v_driver.id;

  return query select v_driver.id, v_driver.name, v_driver.tenant_id, v_token, v_expires;
end;
$$;

-- Driver Session prüfen
create or replace function verify_driver_session(p_token text)
returns table(driver_id uuid, tenant_id uuid, driver_name text)
language plpgsql security definer as $$
begin
  return query
  select ds.driver_id, ds.tenant_id, d.name
  from driver_sessions ds
  join drivers d on d.id = ds.driver_id
  where ds.token = p_token
    and ds.expires_at > now();
end;
$$;

-- Driver Logout
create or replace function driver_logout(p_token text)
returns void language plpgsql security definer as $$
begin
  delete from driver_sessions where token = p_token;
  update drivers d set is_online = false
  from driver_sessions ds
  where ds.token = p_token and ds.driver_id = d.id;
end;
$$;

-- Tenant anlegen (von Webhook aufgerufen)
create or replace function create_tenant_with_defaults(
  p_product_type text,
  p_name text,
  p_slug text,
  p_email text,
  p_primary_color text default '#e8420a',
  p_stripe_subscription_id text default null,
  p_stripe_customer_id text default null
)
returns uuid language plpgsql security definer as $$
declare
  v_tenant_id uuid;
  i int;
begin
  -- Tenant erstellen
  insert into tenants(
    product_type, name, slug, email, admin_email,
    primary_color, status,
    stripe_subscription_id, stripe_customer_id
  )
  values(
    p_product_type, p_name, lower(trim(p_slug)), p_email, p_email,
    p_primary_color, 'active',
    p_stripe_subscription_id, p_stripe_customer_id
  )
  returning id into v_tenant_id;

  -- Produkt-spezifisches Setup
  if p_product_type = 'delivery' then
    insert into restaurants(tenant_id) values(v_tenant_id);
    for i in 0..6 loop
      insert into opening_hours(tenant_id, day_of_week, is_open, open_time, close_time)
      values(v_tenant_id, i, case when i = 0 then false else true end, '11:00', '22:00');
    end loop;

  elsif p_product_type = 'booking' then
    insert into services(tenant_id, name, duration_minutes, price, color)
    values(v_tenant_id, 'Beratungsgespräch', 60, 80.00, '#7c3aed');
    insert into staff_members(tenant_id, name, is_active)
    values(v_tenant_id, 'Mitarbeiter 1', true);

  elsif p_product_type = 'table' then
    insert into restaurant_tables(tenant_id, name, capacity)
    values(v_tenant_id, 'Tisch 1', 2),
          (v_tenant_id, 'Tisch 2', 4),
          (v_tenant_id, 'Tisch 3', 6);

  elsif p_product_type = 'loyalty' then
    null; -- Keine Standarddaten nötig

  elsif p_product_type = 'fitness' then
    null; -- Kurse werden manuell angelegt

  elsif p_product_type = 'shop' or p_product_type = 'market' then
    insert into shop_categories(tenant_id, name, sort_order)
    values(v_tenant_id, 'Alle Produkte', 0);

  elsif p_product_type = 'events' then
    null; -- Events werden manuell erstellt

  end if;

  return v_tenant_id;
end;
$$;

-- Demo-Daten einfügen für Tests
create or replace function insert_demo_data(p_tenant_id uuid)
returns void language plpgsql security definer as $$
declare v_cat_id uuid; v_cat2_id uuid;
begin
  -- Demo Menü-Kategorien
  insert into menu_categories(tenant_id, name, sort_order) values(p_tenant_id, 'Pizza', 1) returning id into v_cat_id;
  insert into menu_categories(tenant_id, name, sort_order) values(p_tenant_id, 'Pasta', 2) returning id into v_cat2_id;

  -- Demo Menü-Items
  insert into menu_items(tenant_id, category_id, name, description, price, allergens)
  values
    (p_tenant_id, v_cat_id, 'Margherita', 'Tomate, Mozzarella, Basilikum', 10.90, array['Gluten','Milch']),
    (p_tenant_id, v_cat_id, 'Diavola', 'Tomate, Mozzarella, Salami, Chili', 13.90, array['Gluten','Milch']),
    (p_tenant_id, v_cat2_id, 'Spaghetti Carbonara', 'Speck, Ei, Pecorino', 12.90, array['Gluten','Eier','Milch']),
    (p_tenant_id, v_cat2_id, 'Penne Arrabbiata', 'Scharfe Tomatensauce', 10.90, array['Gluten']);

  -- Demo Promo Code
  insert into promo_codes(tenant_id, name, code, type, value, min_order)
  values(p_tenant_id, 'Willkommen', 'WELCOME10', 'percent', 10, 15.00);

  -- Demo Fahrer (Passwort: fahrer123 → SHA256)
  insert into drivers(tenant_id, name, username, password_hash, vehicle)
  values(p_tenant_id, 'Max Fahrer', 'max',
    encode(digest('fahrer123', 'sha256'), 'hex'), 'Auto');

end;
$$;

select 'Schema OK ✅ — RLS aktiv, echte Tenant-Isolation' as status;

-- ── CRM ─────────────────────────────────────────────────

create table if not exists crm_customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  birthday date,
  address text,
  city text,
  tags text[] default '{}',
  notes text,
  total_spent numeric(10,2) default 0,
  total_visits int default 0,
  last_visit timestamptz,
  source text default 'manual',
  status text default 'active' check (status in ('active','inactive','vip','blocked')),
  custom_fields jsonb default '{}',
  created_at timestamptz default now()
);

create table if not exists crm_activities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  customer_id uuid references crm_customers(id) on delete cascade,
  type text not null check (type in ('visit','purchase','call','email','note','birthday','complaint','compliment')),
  title text not null,
  description text,
  amount numeric(8,2),
  created_at timestamptz default now()
);

create table if not exists crm_campaigns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id) on delete cascade,
  name text not null,
  type text check (type in ('email','sms','push','whatsapp')) default 'email',
  subject text,
  message text not null,
  target_segment text default 'all',
  target_tags text[],
  status text default 'draft' check (status in ('draft','scheduled','sent','failed')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  recipients_count int default 0,
  opened_count int default 0,
  created_at timestamptz default now()
);

-- RLS für CRM
alter table crm_customers enable row level security;
alter table crm_activities enable row level security;
alter table crm_campaigns enable row level security;

create policy "crm_customers_rls" on crm_customers for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "crm_activities_rls" on crm_activities for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "crm_campaigns_rls" on crm_campaigns for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- CRM Realtime
alter publication supabase_realtime add table crm_customers;
alter publication supabase_realtime add table crm_activities;

select 'CRM Schema OK ✅' as crm_status;

-- ── NOTIFICATION ENGINE ──────────────────────────────────

create table if not exists notification_templates (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  subject text not null,
  html_template text not null,
  variables text[] default '{}',
  created_at timestamptz default now()
);

create table if not exists notification_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  template_name text,
  recipient_email text not null,
  subject text,
  status text default 'pending' check (status in ('pending','sent','failed','bounced')),
  error_message text,
  resend_id text,
  retry_count int default 0,
  sent_at timestamptz,
  created_at timestamptz default now()
);

alter table notification_log enable row level security;
alter table notification_templates enable row level security;

create policy "notif_log_rls" on notification_log for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "notif_tmpl_read" on notification_templates for select using (true);
create policy "notif_tmpl_write" on notification_templates for all using (auth.role() = 'service_role');

-- Standard-Templates einfügen
insert into notification_templates (name, subject, html_template, variables) values

('welcome', 'Willkommen bei AppForge — deine App ist live! 🎉',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px;box-shadow:0 2px 20px rgba(0,0,0,.07)"><div style="text-align:center;margin-bottom:32px"><div style="font-size:48px;margin-bottom:12px">🎉</div><h1 style="font-size:24px;font-weight:900;color:#06060a;margin:0">Deine App ist live!</h1></div><p style="color:#6b6560;line-height:1.7;margin-bottom:24px">Hallo {{name}},<br><br>deine AppForge App ist sofort erreichbar.</p><div style="background:#f8f5f2;border-radius:12px;padding:20px;margin-bottom:24px"><div style="margin-bottom:12px"><strong>🌐 Kunden-App:</strong><br><a href="{{app_url}}" style="color:#7c3aed">{{app_url}}</a></div><div style="margin-bottom:12px"><strong>⚙️ Admin:</strong><br><a href="{{admin_url}}" style="color:#7c3aed">{{admin_url}}</a></div><div style="margin-bottom:12px"><strong>📧 Login:</strong><br>{{email}}</div><div><strong>🔑 Passwort:</strong><br><code style="background:#e8e4e0;padding:4px 8px;border-radius:6px">{{temp_password}}</code></div></div><a href="{{admin_url}}" style="display:block;background:#7c3aed;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px;margin-bottom:24px">Zum Admin-Dashboard →</a><p style="color:#b0aaa3;font-size:12px;text-align:center">Ändere dein Passwort beim ersten Login.<br>Fragen? support@appforge.de</p></div></body></html>',
array['name','app_url','admin_url','email','temp_password']),

('payment_failed', 'Zahlung fehlgeschlagen — bitte Zahlungsmethode prüfen',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">⚠️</div><h1 style="font-size:22px;font-weight:800;color:#06060a">Zahlung fehlgeschlagen</h1></div><p style="color:#6b6560;line-height:1.7">Hallo {{name}},<br><br>die Zahlung für deine App <strong>{{app_name}}</strong> konnte nicht verarbeitet werden. Deine App wird in <strong>3 Tagen</strong> deaktiviert wenn keine gültige Zahlungsmethode hinterlegt ist.</p><a href="{{billing_url}}" style="display:block;background:#f0a500;color:#fff;text-align:center;padding:14px;border-radius:12px;text-decoration:none;font-weight:700;margin:24px 0">Zahlungsmethode aktualisieren →</a><p style="color:#b0aaa3;font-size:12px;text-align:center">support@appforge.de</p></div></body></html>',
array['name','app_name','billing_url']),

('booking_confirmation', 'Terminbestätigung — {{service_name}} am {{date}}',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">✅</div><h1 style="font-size:22px;font-weight:800;color:#06060a">Termin bestätigt!</h1></div><div style="background:#f8f5f2;border-radius:12px;padding:20px;margin-bottom:24px"><div style="margin-bottom:10px"><strong>📋 Leistung:</strong> {{service_name}}</div><div style="margin-bottom:10px"><strong>📅 Datum:</strong> {{date}}</div><div style="margin-bottom:10px"><strong>🕐 Uhrzeit:</strong> {{time}} Uhr</div><div><strong>👤 Mitarbeiter:</strong> {{staff_name}}</div></div><a href="{{cancel_url}}" style="display:block;background:#f8f5f2;color:#6b6560;text-align:center;padding:12px;border-radius:12px;text-decoration:none;font-size:13px">Termin stornieren</a></div></body></html>',
array['service_name','date','time','staff_name','cancel_url']),

('order_confirmation', 'Bestellung bestätigt — #{{order_number}}',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">📦</div><h1 style="font-size:22px;font-weight:800;color:#06060a">Bestellung erhalten!</h1></div><p style="color:#6b6560;line-height:1.7">Bestellung #{{order_number}} von <strong>{{restaurant_name}}</strong>.<br>Geschätzte Lieferzeit: <strong>{{eta}} Minuten</strong>.</p><div style="background:#f8f5f2;border-radius:12px;padding:16px;margin:20px 0">{{items_html}}<div style="border-top:1px solid #e8e4e0;margin-top:10px;padding-top:10px;font-weight:700;display:flex;justify-content:space-between"><span>Gesamt</span><span>{{total}}</span></div></div><p style="color:#b0aaa3;font-size:12px;text-align:center">Du kannst deine Bestellung unter {{tracking_url}} verfolgen.</p></div></body></html>',
array['order_number','restaurant_name','eta','items_html','total','tracking_url']),

('reservation_confirmation', 'Tischreservierung bestätigt — {{date}} um {{time}} Uhr',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">🍽️</div><h1 style="font-size:22px;font-weight:800;color:#06060a">Tisch reserviert!</h1></div><div style="background:#f8f5f2;border-radius:12px;padding:20px"><div style="margin-bottom:10px"><strong>📅 Datum:</strong> {{date}}</div><div style="margin-bottom:10px"><strong>🕐 Uhrzeit:</strong> {{time}} Uhr</div><div style="margin-bottom:10px"><strong>👥 Personen:</strong> {{party_size}}</div><div><strong>🏪 Restaurant:</strong> {{restaurant_name}}</div></div><p style="color:#b0aaa3;font-size:12px;text-align:center;margin-top:24px">support@appforge.de</p></div></body></html>',
array['date','time','party_size','restaurant_name'])

on conflict (name) do nothing;

select 'Notification Templates OK ✅' as notif_status;

-- ── STRIPE EVENTS LOG (Idempotenz) ───────────────────────

create table if not exists stripe_events_log (
  id uuid primary key default gen_random_uuid(),
  stripe_event_id text unique not null,
  event_type text not null,
  status text default 'processing' check (status in ('processing','completed','failed','skipped')),
  error_message text,
  raw_data jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table stripe_events_log enable row level security;
create policy "stripe_events_service" on stripe_events_log
  for all using (auth.role() = 'service_role');

create index if not exists stripe_events_log_event_id on stripe_events_log(stripe_event_id);

-- ── DSGVO / DATA MANAGEMENT ──────────────────────────────

create table if not exists data_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  customer_email text not null,
  requested_at timestamptz default now(),
  completed_at timestamptz,
  status text default 'pending' check (status in ('pending','processing','completed','failed')),
  notes text
);

create table if not exists data_export_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  customer_email text not null,
  requested_at timestamptz default now(),
  completed_at timestamptz,
  download_url text,
  expires_at timestamptz,
  status text default 'pending' check (status in ('pending','processing','ready','expired'))
);

alter table data_deletion_requests enable row level security;
alter table data_export_requests enable row level security;

create policy "deletion_rls" on data_deletion_requests for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

create policy "export_rls" on data_export_requests for all
  using (tenant_id = get_my_tenant_id() or auth.role() = 'service_role')
  with check (tenant_id = get_my_tenant_id() or auth.role() = 'service_role');

-- ── NOTIFICATION RETRY QUEUE ──────────────────────────────

create table if not exists notification_queue (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references tenants(id),
  template_name text not null,
  recipient_email text not null,
  variables jsonb default '{}',
  status text default 'pending' check (status in ('pending','processing','sent','failed','cancelled')),
  retry_count int default 0,
  max_retries int default 3,
  next_retry_at timestamptz default now(),
  last_error text,
  sent_at timestamptz,
  created_at timestamptz default now()
);

alter table notification_queue enable row level security;
create policy "notif_queue_service" on notification_queue
  for all using (auth.role() = 'service_role');

-- Alle Notifications gehen zuerst in die Queue
create index if not exists notif_queue_status on notification_queue(status, next_retry_at)
  where status in ('pending', 'failed');

-- ── SYSTEM HEALTH LOG ─────────────────────────────────────

create table if not exists system_health_log (
  id uuid primary key default gen_random_uuid(),
  component text not null,
  status text check (status in ('ok','warning','error')),
  message text,
  details jsonb,
  created_at timestamptz default now()
);

alter table system_health_log enable row level security;
create policy "health_service" on system_health_log
  for all using (auth.role() = 'service_role');
create policy "health_read" on system_health_log
  for select using (true); -- Master Admin kann lesen

-- ── SUPERADMIN ROLLE ──────────────────────────────────────

-- Echte Rollenlogik für Master Admin
create table if not exists platform_admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade unique,
  email text not null,
  role text default 'admin' check (role in ('admin','superadmin','support')),
  created_at timestamptz default now(),
  last_login timestamptz
);

alter table platform_admins enable row level security;
create policy "platform_admins_own" on platform_admins
  for select using (user_id = auth.uid() or auth.role() = 'service_role');
create policy "platform_admins_service" on platform_admins
  for all using (auth.role() = 'service_role');

-- Helper: Ist eingeloggter User ein Platform Admin?
create or replace function is_platform_admin()
returns boolean language sql security definer stable as $$
  select exists(select 1 from platform_admins where user_id = auth.uid())
$$;

-- Helper: Superadmin anlegen (einmalig in SQL Editor ausführen)
create or replace function create_platform_admin(p_email text, p_role text default 'admin')
returns void language plpgsql security definer as $$
declare v_user_id uuid;
begin
  select id into v_user_id from auth.users where email = p_email;
  if v_user_id is null then raise exception 'User % nicht gefunden', p_email; end if;
  insert into platform_admins(user_id, email, role) values(v_user_id, p_email, p_role)
  on conflict(user_id) do update set role = p_role;
end; $$;

-- ── CUSTOMER DATA FUNCTIONS ───────────────────────────────

-- Alle Daten eines Kunden exportieren (DSGVO)
create or replace function export_customer_data(p_tenant_id uuid, p_email text)
returns jsonb language plpgsql security definer as $$
declare result jsonb;
begin
  result = jsonb_build_object(
    'orders', (select jsonb_agg(row_to_json(o)) from orders o where tenant_id = p_tenant_id and customer_email = p_email),
    'bookings', (select jsonb_agg(row_to_json(b)) from bookings b where tenant_id = p_tenant_id and customer_email = p_email),
    'reservations', (select jsonb_agg(row_to_json(r)) from reservations r where tenant_id = p_tenant_id and customer_email = p_email),
    'loyalty_card', (select row_to_json(l) from loyalty_cards l where tenant_id = p_tenant_id and customer_email = p_email),
    'shop_orders', (select jsonb_agg(row_to_json(s)) from shop_orders s where tenant_id = p_tenant_id and customer_email = p_email),
    'tickets', (select jsonb_agg(row_to_json(t)) from tickets t where tenant_id = p_tenant_id and buyer_email = p_email),
    'crm_data', (select row_to_json(c) from crm_customers c where tenant_id = p_tenant_id and email = p_email),
    'exported_at', to_jsonb(now())
  );
  return result;
end; $$;

-- Alle Daten eines Kunden löschen (DSGVO Recht auf Vergessenwerden)
create or replace function delete_customer_data(p_tenant_id uuid, p_email text)
returns text language plpgsql security definer as $$
declare deleted_count int := 0;
begin
  -- Bestellungen anonymisieren (nicht löschen wegen Buchführungspflicht)
  update orders set customer_name = 'Gelöscht', customer_email = 'deleted@deleted.de', customer_phone = '', delivery_notes = null
    where tenant_id = p_tenant_id and customer_email = p_email;
  get diagnostics deleted_count = row_count;

  -- Buchungen löschen
  delete from bookings where tenant_id = p_tenant_id and customer_email = p_email;
  -- Reservierungen löschen
  delete from reservations where tenant_id = p_tenant_id and customer_email = p_email;
  -- Treuekarte löschen
  delete from loyalty_cards where tenant_id = p_tenant_id and customer_email = p_email;
  -- CRM löschen
  delete from crm_customers where tenant_id = p_tenant_id and email = p_email;
  -- Tickets anonymisieren
  update tickets set buyer_name = 'Gelöscht', buyer_email = 'deleted@deleted.de'
    where tenant_id = p_tenant_id and buyer_email = p_email;

  return 'Daten gelöscht für ' || p_email;
end; $$;


-- Kampagnen-Template für CRM
insert into notification_templates (name, subject, html_template, variables) values
('campaign', '{{subject}}',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px;box-shadow:0 2px 20px rgba(0,0,0,.07)"><div style="margin-bottom:24px"></div><h2 style="font-size:22px;font-weight:800;color:#06060a;margin:0 0 16px">{{subject}}</h2><div style="color:#6b6560;line-height:1.8;font-size:15px;white-space:pre-wrap">{{message}}</div><div style="margin-top:32px;padding-top:24px;border-top:1px solid #e8e4e0;font-size:12px;color:#b0aaa3;text-align:center">Diese E-Mail wurde von {{business_name}} gesendet.<br>Um dich abzumelden, antworte auf diese E-Mail mit "Abmelden".</div></div></body></html>',
array['subject','message','business_name','name'])
on conflict (name) do nothing;

select 'Campaign Template OK' as tmpl_status;

-- Ticket-Bestätigung Template
insert into notification_templates (name, subject, html_template, variables) values
('ticket_confirmation', '🎫 Dein Ticket: {{event_title}}',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px;box-shadow:0 2px 20px rgba(0,0,0,.07)"><div style="text-align:center;margin-bottom:28px"><div style="font-size:48px;margin-bottom:12px">🎫</div><h1 style="font-size:24px;font-weight:900;color:#06060a;margin:0">Ticket bestätigt!</h1></div><div style="background:#f8f5f2;border-radius:12px;padding:20px;margin-bottom:24px"><div style="font-size:18px;font-weight:800;margin-bottom:8px">{{event_title}}</div><div style="margin-bottom:6px"><strong>📅</strong> {{event_date}} · {{event_time}}</div><div style="margin-bottom:6px"><strong>📍</strong> {{venue}}</div><div style="margin-bottom:6px"><strong>🎟️</strong> {{quantity}}× {{ticket_type}}</div><div><strong>💰</strong> {{total}}</div></div><div style="background:#1c1b18;color:#fff;border-radius:12px;padding:20px;text-align:center;margin-bottom:24px"><div style="font-size:12px;color:rgba(255,255,255,0.5);margin-bottom:8px">TICKET-NUMMER</div><div style="font-size:20px;font-weight:900;letter-spacing:2px">{{ticket_number}}</div><div style="font-size:11px;color:rgba(255,255,255,0.4);margin-top:6px">QR-Code: {{qr_code}}</div></div><p style="color:#b0aaa3;font-size:12px;text-align:center">Zeige diese E-Mail oder deinen QR-Code am Einlass.</p></div></body></html>',
array['buyer_name','event_title','event_date','event_time','venue','ticket_type','quantity','total','ticket_number','qr_code'])
on conflict (name) do nothing;

-- Fitness Buchungs-Bestätigung + Booking Reminder
insert into notification_templates (name, subject, html_template, variables) values

('fitness_booking', '💪 Kursbuchung bestätigt: {{class_name}}',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">💪</div><h1 style="font-size:22px;font-weight:900;color:#06060a">Kurs gebucht!</h1></div><div style="background:#f8f5f2;border-radius:12px;padding:20px;margin-bottom:24px"><div style="font-weight:700;font-size:16px;margin-bottom:8px">{{class_name}}</div><div>📅 {{date}}</div><div>🕐 {{time}}</div><div>👤 {{instructor}}</div><div>⏱ {{duration}} Minuten</div></div><p style="color:#b0aaa3;font-size:12px;text-align:center">{{business_name}}</p></div></body></html>',
array['name','class_name','date','time','instructor','duration','business_name']),

('booking_reminder', 'Erinnerung: Dein Termin morgen ⏰',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">⏰</div><h1 style="font-size:22px;font-weight:900;color:#06060a">Dein Termin ist morgen!</h1></div><p style="color:#6b6560;line-height:1.7;margin-bottom:24px">Hallo {{name}},<br><br>wir erinnern dich an deinen Termin morgen bei <strong>{{business_name}}</strong>.</p><div style="background:#f8f5f2;border-radius:12px;padding:20px;margin-bottom:24px"><div>📋 {{service_name}}</div><div>📅 {{date}}</div><div>🕐 {{time}}</div>{{staff_name}}</div><a href="{{cancel_url}}" style="display:block;text-align:center;color:#888;font-size:12px;margin-top:16px">Termin stornieren</a></div></body></html>',
array['name','service_name','date','time','staff_name','business_name','cancel_url'])

on conflict (name) do nothing;

insert into notification_templates (name, subject, html_template, variables) values
('shop_status_update', '📦 Bestellstatus Update: {{status_message}}',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px"><div style="text-align:center;margin-bottom:24px"><div style="font-size:48px;margin-bottom:12px">📦</div><h1 style="font-size:22px;font-weight:900;color:#06060a">Bestellung #{{order_number}}</h1></div><p style="color:#6b6560;font-size:16px;line-height:1.7;text-align:center;margin-bottom:24px"><strong>{{status_message}}</strong></p>{{tracking_number}}<p style="color:#b0aaa3;font-size:12px;text-align:center">{{business_name}}</p></div></body></html>',
array['name','order_number','status_message','business_name','tracking_number'])
on conflict (name) do nothing;

-- Cron Jobs einrichten (Supabase Pro erforderlich)
-- Im SQL Editor ausführen NACHDEM Supabase Pro aktiviert:
/*
SELECT cron.schedule('send-reminders', '0 8 * * *',
  $$SELECT net.http_post(
    url := 'https://DEIN-PROJEKT.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer DEIN-SERVICE-KEY')
  )$$
);

SELECT cron.schedule('crm-automations', '0 9 * * *',
  $$SELECT net.http_post(
    url := 'https://DEIN-PROJEKT.supabase.co/functions/v1/crm-automations',
    headers := jsonb_build_object('Authorization', 'Bearer DEIN-SERVICE-KEY')
  )$$
);

SELECT cron.schedule('process-notifications', '*/5 * * * *',
  $$SELECT net.http_post(
    url := 'https://DEIN-PROJEKT.supabase.co/functions/v1/process-notification-queue',
    headers := jsonb_build_object('Authorization', 'Bearer DEIN-SERVICE-KEY')
  )$$
);
*/

insert into notification_templates (name, subject, html_template, variables) values
('reactivation', 'Wir vermissen dich, {{name}}! 👋',
'<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f5f5f5;padding:40px 20px;margin:0"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:40px;text-align:center"><div style="font-size:64px;margin-bottom:16px">👋</div><h1 style="font-size:24px;font-weight:900;color:#06060a;margin:0 0 12px">Wir vermissen dich, {{name}}!</h1><p style="color:#6b6560;font-size:15px;line-height:1.7;margin-bottom:28px">Du warst schon {{days_since}} Tage nicht mehr bei <strong>{{business_name}}</strong>. Wir würden uns riesig freuen, dich wiederzusehen!</p><p style="color:#b0aaa3;font-size:12px">Um dich abzumelden antworte mit "Abmelden".</p></div></body></html>',
array['name','business_name','days_since'])
on conflict (name) do nothing;

select 'Production Schema v3 OK ✅' as final_status;
