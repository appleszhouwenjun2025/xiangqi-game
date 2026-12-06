-- ============================================================
-- 中国象棋 · Supabase 表结构（匿名试用版，生产环境请收紧 RLS）
-- 在 Supabase Dashboard → SQL Editor 中一次性执行本文件。
-- ============================================================

-- 1. 玩家本地档案：战绩 / 棋谱云同步（以本地生成的匿名 ID 为键）
create table if not exists profiles (
  id          text primary key,            -- 本地匿名 UUID（localStorage 生成）
  nickname    text,
  stats       jsonb default '{}',
  recent      jsonb default '[]',
  updated_at  timestamptz default now()
);

-- 2. 房间：断线 30 秒内保留；allow_spectators 为房主观战开关
create table if not exists rooms (
  code              text primary key,        -- 4 位房间码
  host_id           text,
  host_nick         text,
  allow_spectators boolean default true,
  state             jsonb default '{}',      -- 棋谱 / 分色等快照
  expires_at        timestamptz default now() + interval '30 seconds',
  created_at        timestamptz default now()
);

-- 3. 房间成员（在线 presence）：用于观战人数统计
create table if not exists room_members (
  code       text references rooms(code) on delete cascade,
  client_id  text,
  role       text default 'guest',          -- host / guest / spectator
  nickname   text,
  last_seen  timestamptz default now(),
  primary key (code, client_id)
);

-- 4. 分享卡片：对局结束后落库，凭 id 生成可回看的分享链接
create table if not exists shares (
  id         uuid primary key default gen_random_uuid(),
  result     text,
  moves      int,
  duration   text,
  note       text,
  payload    jsonb default '{}',             -- 棋谱坐标、局面 FEN 等
  created_at timestamptz default now()
);

-- 索引：按房间查在线成员、按过期时间清理
create index if not exists idx_members_code     on room_members(code);
create index if not exists idx_rooms_expires    on rooms(expires_at);
create index if not exists idx_shares_created  on shares(created_at desc);

-- ------------------------------------------------------------
-- 匿名试用策略：允许任意已登录/匿名客户端读写（仅适合个人试用）
-- 正式上线时应改为基于 auth.uid() 的行级权限，并关闭匿名写。
-- ------------------------------------------------------------
alter table profiles      enable row level security;
alter table rooms         enable row level security;
alter table room_members  enable row level security;
alter table shares        enable row level security;

create policy "anon profiles"  on profiles      for all using (true) with check (true);
create policy "anon rooms"     on rooms         for all using (true) with check (true);
create policy "anon members"  on room_members  for all using (true) with check (true);
create policy "anon shares"    on shares        for all using (true) with check (true);

-- 基础表/序列授权（RLS 策略之外，anon 角色还需要 GRANT 才能访问 REST）
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table
  public.profiles, public.rooms, public.room_members, public.shares
  to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- 可选：定时清理过期房间与离线成员（Supabase 定时任务 / pg_cron）
-- delete from rooms        where expires_at < now();
-- delete from room_members where last_seen  < now() - interval '30 seconds';
