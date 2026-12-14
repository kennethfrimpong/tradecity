-- An invitation is not a sale. Only checkout reserves stock and creates an order.
create table meal_treats (
  id integer generated always as identity primary key,
  vendor_id integer not null references vendors,
  sender_id integer not null references users,
  recipient_id integer references users,
  token_hash text unique not null,
  token_enc text not null,
  items jsonb not null,
  expires_at timestamptz not null,
  fulfilment text check (fulfilment in ('pickup','delivery')),
  private_details text,
  fee integer,
  match_code text,
  order_id integer unique references orders,
  check (sender_id <> recipient_id)
);
create index meal_treats_pending on meal_treats(sender_id, vendor_id) where order_id is null;
alter table orders add column is_treat boolean not null default false;
