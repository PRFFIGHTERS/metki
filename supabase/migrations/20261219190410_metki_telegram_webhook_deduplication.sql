create table if not exists public.metki_telegram_updates (
  update_id bigint primary key,
  status text not null default 'processing'
    check (status in ('processing', 'processed')),
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists metki_telegram_updates_received_at_idx
  on public.metki_telegram_updates (received_at);

alter table public.metki_telegram_updates enable row level security;

revoke all on table public.metki_telegram_updates from anon, authenticated;
grant all on table public.metki_telegram_updates to service_role;
