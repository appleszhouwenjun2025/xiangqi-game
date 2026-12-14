-- ============================================================
-- 中国象棋 · Supabase v5 迁移脚本（幂等，可重复执行）
-- 前置：已执行 schema.sql / v2 / v4
-- 内容：
--   1. collections / games 增加 标签 / 置顶 / 可见性 / 备注 / 更新时间
--   2. accounts 增加 段位 / 头像 / 多端同步偏好
--   3. 匿名表 RLS 收紧：profiles 绑定 auth；rooms 公开读、本人写；members 本人写
--   4. RPC：match_player 自动匹配、save_preferences 偏好多端同步
--   5. 排行榜按段位分组视图
-- 在 Supabase Dashboard → SQL Editor 整份运行。
-- ============================================================

-- ---------- 1. 棋谱 / 收藏扩展列 ----------
alter table public.collections
  add column if not exists tags        jsonb     default '[]'::jsonb,
  add column if not exists pinned       boolean   default false,
  add column if not exists visibility   text      default 'private',
  add column if not exists updated_at   timestamptz default now();

alter table public.games
  add column if not exists note         text,
  add column if not exists tags        jsonb     default '[]'::jsonb,
  add column if not exists pinned       boolean   default false,
  add column if not exists visibility   text      default 'private',
  add column if not exists updated_at   timestamptz default now();

-- ---------- 2. 账号扩展列 ----------
alter table public.accounts
  add column if not exists tier         text,
  add column if not exists avatar_url   text,
  add column if not exists prefs        jsonb     default '{}'::jsonb;

-- ---------- 3. RLS 收紧 ----------
-- 3.1 profiles：补绑 auth 账号，去掉全匿名写
alter table public.profiles add column if not exists auth_id uuid references auth.users(id) on delete cascade;
alter table public.profiles enable row level security;
drop policy if exists "anon profiles" on public.profiles;
drop policy if exists profiles_read_own on public.profiles;
drop policy if exists profiles_write_own on public.profiles;
create policy profiles_read_own  on public.profiles for select
  using (auth.uid() = auth_id or id = current_setting('xq.local_id', true));
create policy profiles_write_own on public.profiles for all
  using (auth.uid() = auth_id) with check (auth.uid() = auth_id);

-- 3.2 rooms：大厅需公开列出；写操作限定本人 client/host
alter table public.rooms enable row level security;
drop policy if exists "anon rooms" on public.rooms;
drop policy if exists rooms_public_read on public.rooms;
drop policy if exists rooms_own_write on public.rooms;
create policy rooms_public_read on public.rooms for select using (true);
create policy rooms_own_write   on public.rooms for all
  using (host_id = current_setting('xq.client_id', true))
  with check (host_id = current_setting('xq.client_id', true));

-- 3.3 room_members：公开读（观战人数），仅本人可写自己的 presence
alter table public.room_members enable row level security;
drop policy if exists "anon members" on public.room_members;
drop policy if exists members_public_read on public.room_members;
drop policy if exists members_own_write on public.room_members;
create policy members_public_read on public.room_members for select using (true);
create policy members_own_write   on public.room_members for all
  using (client_id = current_setting('xq.client_id', true))
  with check (client_id = current_setting('xq.client_id', true));

-- 3.4 collections / games：仅本人读写
alter table public.collections enable row level security;
drop policy if exists collections_own on public.collections;
create policy collections_own on public.collections for all
  using (auth.uid() = account_id) with check (auth.uid() = account_id);

alter table public.games enable row level security;
drop policy if exists games_own on public.games;
create policy games_own on public.games for all
  using (auth.uid() = account_id) with check (auth.uid() = account_id);

-- ---------- 4. RPC：自动匹配（找一个等待中的空位房间） ----------
create or replace function public.match_player(p_rating integer default 1200)
returns table(code text, host_nick text, ping_ms integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
    select r.code, r.host_nick, 0 as ping_ms
    from public.rooms r
    where r.expires_at > now()
      and (r.state->>'seats') is distinct from 'full'
    order by abs(coalesce((r.state->>'rating')::integer, 1200) - p_rating) asc
    limit 1;
end $$;

-- ---------- 5. RPC：偏好多端同步 ----------
create or replace function public.save_preferences(p_prefs jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '未登录'; end if;
  update public.accounts set prefs = p_prefs, updated_at = now() where id = auth.uid();
end $$;

-- ---------- 6. 排行榜段位分组视图 ----------
create or replace view public.leaderboard_tier as
select a.id, a.nickname, a.rating, a.wins, a.losses, a.draws, a.streak,
  case
    when a.games_played < 5 then '入门'
    when (a.wins::numeric / nullif(a.games_played,0)) < 0.35 then '初级'
    when (a.wins::numeric / nullif(a.games_played,0)) < 0.50 then '中级'
    when (a.wins::numeric / nullif(a.games_played,0)) < 0.65 then '高级'
    when a.games_played >= 30 then '特级大师'
    else '大师'
  end as tier
from public.accounts a;

grant select on public.leaderboard_tier to authenticated, anon;

-- ---------- 7. 实时订阅补表 ----------
do $$ begin
  alter publication supabase_realtime add table public.games;
  alter publication supabase_realtime add table public.collections;
exception when duplicate_object then null; end $$;
