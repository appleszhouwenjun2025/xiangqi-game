-- v3：未完成对局云草稿（每账号一条，自动覆盖）
create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.accounts(id) on delete cascade not null,
  fen text,
  moves jsonb not null default '[]'::jsonb,
  side int default 0,
  updated_at timestamptz not null default now()
);
create unique index if not exists drafts_account_uidx on public.drafts(account_id);

alter table public.drafts enable row level security;

drop policy if exists drafts_read_own on public.drafts;
create policy drafts_read_own on public.drafts for select using (auth.uid() = account_id);

drop policy if exists drafts_write_own on public.drafts;
create policy drafts_write_own on public.drafts for all using (auth.uid() = account_id) with check (auth.uid() = account_id);

-- Realtime
alter publication supabase_realtime add table public.drafts;
