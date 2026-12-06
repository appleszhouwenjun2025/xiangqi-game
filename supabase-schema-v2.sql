-- ============================================================
-- 中国象棋 · Supabase 后端 v2（账号 / 积分 / 棋谱 / 题库 / 排行 / 赛事）
-- 前置：先执行 supabase-schema.sql（profiles / rooms / room_members / shares）。
-- 在 Supabase Dashboard → SQL Editor 中一次性执行本脚本；可重复执行（幂等）。
-- 说明：v2 以 Supabase Auth 的 auth.uid() 为准；旧匿名 profiles 表保留兼容。
-- ============================================================

-- ---------- 1. 账号档案（绑定 auth.users） ----------
create table if not exists public.accounts (
  id             uuid primary key references auth.users(id) on delete cascade,
  nickname       text,
  rating         integer not null default 1200,
  wins           integer not null default 0,
  losses         integer not null default 0,
  draws          integer not null default 0,
  streak         integer not null default 0,
  best_streak    integer not null default 0,
  games_played   integer not null default 0,
  favorite_openings jsonb default '{}',
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

-- ---------- 2. 对局记录（云端棋谱 / 战绩维度） ----------
create table if not exists public.games (
  id            uuid primary key default gen_random_uuid(),
  account_id    uuid references public.accounts(id) on delete cascade,
  result        text not null check (result in ('win','loss','draw')),
  mode          text not null default 'ai' check (mode in ('ai','online','local')),
  difficulty    text,
  opponent      jsonb,
  moves         jsonb not null default '[]',
  opening       text,
  duration_sec  integer,
  rating_change integer,
  created_at    timestamptz default now()
);
create index if not exists idx_games_account_time on public.games(account_id, created_at desc);

-- ---------- 3. 杀题 / 残局题库（公共） ----------
create table if not exists public.puzzles (
  id         uuid primary key default gen_random_uuid(),
  title      text,
  fen        text not null,
  solution   jsonb not null default '[]',
  level      integer default 1,
  category   text,
  source     text,
  created_at timestamptz default now()
);

-- ---------- 4. 个人收藏局面 / 题库 ----------
create table if not exists public.collections (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid references public.accounts(id) on delete cascade,
  puzzle_id   uuid references public.puzzles(id) on delete set null,
  saved_fen   text,
  note        text,
  created_at  timestamptz default now()
);
create unique index if not exists uq_collection_item
  on public.collections(account_id, coalesce(puzzle_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(saved_fen, ''));

-- ---------- 5. 公告 / 更新记录 ----------
create table if not exists public.announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  body         text,
  active       boolean default true,
  published_at timestamptz default now()
);

-- ---------- 6. 锦标赛（编排脚手架） ----------
create table if not exists public.tournaments (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  organizer  uuid references public.accounts(id) on delete set null,
  status     text default 'open' check (status in ('open','running','finished','cancelled')),
  config     jsonb default '{}',
  created_at timestamptz default now()
);
create table if not exists public.tournament_entries (
  tournament_id uuid references public.tournaments(id) on delete cascade,
  account_id    uuid references public.accounts(id) on delete cascade,
  standing      jsonb default '{}',
  joined_at     timestamptz default now(),
  primary key (tournament_id, account_id)
);

-- ---------- 7. 分享卡片补字段（兼容旧 shares 表） ----------
alter table public.shares add column if not exists account_id uuid references public.accounts(id) on delete set null;
alter table public.shares add column if not exists visibility text default 'public';

-- ---------- 8. 新用户自动建档 ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.accounts (id, nickname)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nickname', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 9. Elo 期望分 ----------
create or replace function public.rating_expected(ra integer, rb integer)
returns numeric
language sql stable
as $$
  select 1.0 / (1.0 + power(10.0, (rb - ra)::numeric / 400.0));
$$;

-- ---------- 10. 提交一局：写战绩 + 更新积分 / 连胜 ----------
-- 参数：result win|loss|draw；mode ai|online|local；opponent_rating 仅联机传对方分
create or replace function public.submit_game(
  p_result        text,
  p_mode          text,
  p_difficulty    text,
  p_moves         jsonb,
  p_opening       text default null,
  p_duration_sec   integer default null,
  p_opponent_rating integer default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_acc      record;
  v_exp      numeric;
  v_score    numeric;
  v_change   integer;
  v_new_rating integer;
begin
  if auth.uid() is null then
    raise exception 'auth required';
  end if;

  insert into public.games (account_id, result, mode, difficulty, opponent, moves, opening, duration_sec)
  values (
    auth.uid(), p_result, p_mode, p_difficulty,
    case when p_opponent_rating is not null
         then jsonb_build_object('rating', p_opponent_rating) else null end,
    coalesce(p_moves, '[]'::jsonb), p_opening, p_duration_sec
  );

  select * into v_acc from public.accounts where id = auth.uid();

  if p_mode = 'online' and p_opponent_rating is not null then
    v_exp := public.rating_expected(v_acc.rating, p_opponent_rating);
    v_score := case p_result when 'win' then 1.0 when 'draw' then 0.5 else 0.0 end;
    v_change := round(32 * (v_score - v_exp))::integer;
    v_new_rating := greatest(100, v_acc.rating + v_change);
  else
    v_change := 0;
    v_new_rating := v_acc.rating;
  end if;

  update public.accounts set
    wins          = wins + (p_result = 'win')::integer,
    losses        = losses + (p_result = 'loss')::integer,
    draws         = draws + (p_result = 'draw')::integer,
    games_played  = games_played + 1,
    streak        = case p_result when 'win' then streak + 1 when 'draw' then streak else 0 end,
    best_streak   = greatest(best_streak, case p_result when 'win' then streak + 1 else best_streak end),
    rating        = v_new_rating,
    updated_at    = now()
  where id = auth.uid();

  return jsonb_build_object(
    'rating', v_new_rating,
    'rating_change', v_change,
    'games_played', v_acc.games_played + 1
  );
end;
$$;

-- ---------- 11. 排行榜 ----------
create or replace function public.leaderboard(p_limit integer default 20)
returns setof public.accounts
language sql stable
as $$
  select * from public.accounts
  order by rating desc, games_played desc
  limit greatest(1, least(p_limit, 100));
$$;

-- ---------- 12. 个人数据导出 ----------
create or replace function public.export_my_data()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_account jsonb;
  v_games   jsonb;
  v_collections jsonb;
begin
  select row_to_json(a) into v_account from public.accounts a where id = auth.uid();
  select coalesce(jsonb_agg(g order by created_at desc), '[]') into v_games
    from public.games g where account_id = auth.uid();
  select coalesce(jsonb_agg(c), '[]') into v_collections
    from public.collections c where account_id = auth.uid();
  return jsonb_build_object('account', v_account, 'games', v_games, 'collections', v_collections);
end;
$$;

-- ---------- 13. 注销账号并清除个人数据 ----------
create or replace function public.delete_my_data()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  delete from public.accounts where id = auth.uid();
end;
$$;

-- ---------- 14. RLS ----------
alter table public.accounts         enable row level security;
alter table public.games             enable row level security;
alter table public.puzzles           enable row level security;
alter table public.collections      enable row level security;
alter table public.announcements    enable row level security;
alter table public.tournaments      enable row level security;
alter table public.tournament_entries enable row level security;

drop policy if exists "accounts public read"   on public.accounts;
drop policy if exists "accounts own update"    on public.accounts;
drop policy if exists "accounts own delete"    on public.accounts;
create policy "accounts public read" on public.accounts for select using (true);
create policy "accounts own update" on public.accounts for update using (auth.uid() = id);
create policy "accounts own delete"  on public.accounts for delete using (auth.uid() = id);

drop policy if exists "games own read"  on public.games;
drop policy if exists "games own write" on public.games;
create policy "games own read"  on public.games for select using (account_id = auth.uid());
create policy "games own write" on public.games for insert with check (account_id = auth.uid());

drop policy if exists "puzzles public read" on public.puzzles;
create policy "puzzles public read" on public.puzzles for select using (true);
-- 题库写入仅服务角色，不给 anon/authenticated 直接写策略（默认拒绝）。

drop policy if exists "collections own all" on public.collections;
create policy "collections own all" on public.collections for all using (account_id = auth.uid()) with check (account_id = auth.uid());

drop policy if exists "announcements public read" on public.announcements;
create policy "announcements public read" on public.announcements for select using (true);

drop policy if exists "tournaments public read" on public.tournaments;
drop policy if exists "tournaments organizer write" on public.tournaments;
create policy "tournaments public read" on public.tournaments for select using (true);
create policy "tournaments organizer write" on public.tournaments for all using (organizer = auth.uid()) with check (organizer = auth.uid());

drop policy if exists "entries own read"  on public.tournament_entries;
drop policy if exists "entries own write"  on public.tournament_entries;
create policy "entries own read" on public.tournament_entries for select using (account_id = auth.uid());
create policy "entries own write" on public.tournament_entries for insert with check (account_id = auth.uid());

-- ---------- 15. REST 授权 ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table
  public.accounts, public.games, public.puzzles, public.collections,
  public.announcements, public.tournaments, public.tournament_entries
  to authenticated;
grant select on table public.puzzles, public.announcements, public.accounts to anon;
grant usage, select on all sequences in schema public to anon, authenticated;

grant execute on function public.submit_game(text,text,text,jsonb,text,integer,integer) to authenticated;
grant execute on function public.leaderboard(integer) to anon, authenticated;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.delete_my_data() to authenticated;
grant execute on function public.rating_expected(integer,integer) to authenticated;

-- ---------- 16. Realtime 发布（房间 / 对局 / 账号） ----------
do $$
begin
  alter publication supabase_realtime add table public.rooms;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.room_members;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.games;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.accounts;
exception when duplicate_object then null;
end $$;
