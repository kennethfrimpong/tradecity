-- TradeCity commerce: accounts, vendors, catalogue, orders and money.
-- Amounts are whole pesewas (integer). Times are timestamptz.

-- ── Accounts ──────────────────────────────────────────────────────────────────────────────
create table users (
  id integer generated always as identity primary key,
  phone text unique,                       -- E.164, e.g. +233241234567
  email text unique,                       -- stored lower-case
  name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  check (phone is not null or email is not null)
);

create table login_codes (
  id integer generated always as identity primary key,
  channel text not null check (channel in ('sms', 'email')),
  address text not null,                   -- the phone number or email it was sent to
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index login_codes_address on login_codes (address, created_at desc);

-- Sliding-window rate limits: one row per attempt, keyed e.g. 'code:+233…' or 'ip:1.2.3.4'.
create table rate_events (
  key text not null,
  at timestamptz not null default now()
);
create index rate_events_key on rate_events (key, at);

create table sessions (
  token_hash text primary key,
  user_id integer not null references users on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

-- ── Vendors and their stores ─────────────────────────────────────────────────────────────
create table vendors (
  id integer generated always as identity primary key,
  slug text not null unique,
  business_name text not null,             -- legal / trading name
  display_name text not null,              -- what the shop sign says
  tagline text,
  category text,
  contact_phone text,
  contact_email text,
  slot_id text unique,                     -- the in-game shop it takes over, e.g. 'produce-mat'
  status text not null default 'draft' check (status in ('draft', 'live', 'paused')),
  payout_mode text not null default 'managed' check (payout_mode in ('own', 'split', 'managed')),
  commission_bps integer not null default 0 check (commission_bps between 0 and 5000),
  fee_bearer text not null default 'vendor' check (fee_bearer in ('vendor', 'tradecity')),
  paystack_subaccount text,                -- split: ACCT_…
  own_public_key text,                     -- own: pk_…
  own_secret_enc text,                     -- own: sk_… encrypted (AES-256-GCM)
  webhook_token text unique,               -- own: their webhook URL is /api/webhooks/paystack/<token>
  payout_details jsonb,                    -- managed: { method, name, number, bank }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table vendor_members (
  vendor_id integer not null references vendors on delete cascade,
  user_id integer not null references users on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  primary key (vendor_id, user_id)
);
create index vendor_members_user on vendor_members (user_id);

create table store_settings (
  vendor_id integer primary key references vendors on delete cascade,
  hours jsonb not null default '{}',       -- { mon: [["08:00","18:00"]], … }; empty = always open
  accepting_orders boolean not null default true,
  pickup_enabled boolean not null default true,
  pickup_address text,
  pickup_notes text,
  delivery_enabled boolean not null default false,
  min_order_pesewas integer not null default 0 check (min_order_pesewas >= 0),
  notify_phone text
);

create table delivery_zones (
  id integer generated always as identity primary key,
  vendor_id integer not null references vendors on delete cascade,
  name text not null,
  fee_pesewas integer not null check (fee_pesewas >= 0),
  eta text,
  active boolean not null default true,
  sort integer not null default 0
);
create index delivery_zones_vendor on delivery_zones (vendor_id);

create table media (
  id text primary key,                     -- random, also the file name
  vendor_id integer references vendors on delete cascade,
  mime text not null,
  bytes integer not null,
  created_at timestamptz not null default now()
);

create table products (
  id integer generated always as identity primary key,
  vendor_id integer not null references vendors on delete cascade,
  name text not null,
  unit text not null default '',
  description text,
  price_pesewas integer not null check (price_pesewas > 0),
  stock integer check (stock >= 0),        -- null = not tracked
  photo text references media on delete set null,
  kind text not null default 'goods' check (kind in ('goods', 'food', 'service')),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_vendor on products (vendor_id, sort);

-- ── Orders ────────────────────────────────────────────────────────────────────────────────
create table orders (
  id integer generated always as identity primary key,
  code text not null unique,               -- what people read out: TC-7K3M9Q
  user_id integer not null references users,
  vendor_id integer not null references vendors,
  status text not null check (status in ('pending_payment', 'paid', 'accepted', 'declined', 'ready',
    'out_for_delivery', 'completed', 'cancelled', 'expired', 'refunded')),
  fulfilment text not null check (fulfilment in ('pickup', 'delivery')),
  zone_id integer references delivery_zones on delete set null,
  zone_name text,
  address text,
  contact_phone text not null,
  note text,
  subtotal_pesewas integer not null check (subtotal_pesewas > 0),
  delivery_fee_pesewas integer not null default 0 check (delivery_fee_pesewas >= 0),
  total_pesewas integer not null check (total_pesewas > 0),
  -- Fixed when the order is placed, so later changes to the vendor don't rewrite history.
  payout_mode text not null check (payout_mode in ('own', 'split', 'managed')),
  commission_bps integer not null,
  commission_pesewas integer not null check (commission_pesewas >= 0),
  fee_bearer text not null,
  -- Known once Paystack confirms the payment.
  fees_pesewas integer,
  vendor_share_pesewas integer,
  expires_at timestamptz,
  paid_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_vendor on orders (vendor_id, created_at desc);
create index orders_user on orders (user_id, created_at desc);
create index orders_pending on orders (status, expires_at) where status = 'pending_payment';

create table order_items (
  order_id integer not null references orders on delete cascade,
  product_id integer not null references products,
  name text not null,
  unit text not null,
  price_pesewas integer not null,
  qty integer not null check (qty between 1 and 99),
  primary key (order_id, product_id)
);

create table order_events (
  id integer generated always as identity primary key,
  order_id integer not null references orders on delete cascade,
  from_status text,
  to_status text not null,
  actor text not null check (actor in ('shopper', 'vendor', 'admin', 'system', 'paystack')),
  actor_user_id integer references users,
  note text,
  at timestamptz not null default now()
);
create index order_events_order on order_events (order_id, at);

-- ── Money ─────────────────────────────────────────────────────────────────────────────────
create table payments (
  id integer generated always as identity primary key,
  order_id integer not null references orders on delete cascade,
  reference text not null unique,
  account text not null check (account in ('tradecity', 'vendor')),   -- whose Paystack key
  amount_pesewas integer not null,
  status text not null default 'initialized' check (status in ('initialized', 'success', 'failed', 'abandoned')),
  access_code text,
  channel text,
  fees_pesewas integer,
  paid_at timestamptz,
  verified_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order on payments (order_id);
create index payments_open on payments (status, created_at) where status = 'initialized';

create table refunds (
  id integer generated always as identity primary key,
  payment_id integer not null references payments,
  amount_pesewas integer not null check (amount_pesewas > 0),
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  paystack_id text,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Managed vendors: what TradeCity has paid out to them.
create table payouts (
  id integer generated always as identity primary key,
  vendor_id integer not null references vendors,
  amount_pesewas integer not null check (amount_pesewas > 0),
  method text not null,                    -- momo | bank | cash
  reference text,
  note text,
  paid_at timestamptz not null default now(),
  recorded_by integer references users
);

-- Own-Paystack vendors: commission they owe TradeCity, per month.
create table commission_statements (
  id integer generated always as identity primary key,
  vendor_id integer not null references vendors,
  period text not null,                    -- 'YYYY-MM'
  amount_pesewas integer not null default 0,
  status text not null default 'open' check (status in ('open', 'invoiced', 'paid')),
  updated_at timestamptz not null default now(),
  unique (vendor_id, period)
);

create table webhook_events (
  id integer generated always as identity primary key,
  source text not null,                    -- 'tradecity' or 'vendor:<id>'
  event text,
  reference text,
  signature_ok boolean not null,
  payload jsonb,
  received_at timestamptz not null default now()
);

-- ── Vendor applications (built, closed until VENDOR_APPLICATIONS=on) ─────────────────────
create table vendor_applications (
  id integer generated always as identity primary key,
  user_id integer references users,
  business_name text not null,
  category text,
  contact_phone text,
  contact_email text,
  location text,
  about text,
  status text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
