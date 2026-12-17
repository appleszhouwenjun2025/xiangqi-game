-- ============================================================
-- 中国象棋 · Supabase v6 迁移脚本（幂等，可重复执行）
-- 前置：已执行 schema.sql / v2 / v4 / v5
-- 内容：
--   1. 段位分列自动匹配：match_player 按 段位优先 + 评分接近 排序
--   2. 断线座位保留：room_members 增加 held_until，claim_seat 续座
--   3. 过期座位 / 房间清扫 RPC：sweep_expired_seats（可接定时任务）
-- 在 Supabase Dashboard → SQL Editor 整份运行。
-- ============================================================

-- ---------- 1. 断线座位保留列 ----------
alter table public.room_members
  add column if not exists held_until timestamptz;

-- ---------- 2. 占座 / 续座（断线后保留座位，默认 90 秒） ----------
create or replace function public.claim_seat(
  p_code       text,
  p_client     text,
  p_nick       text,
  p_role       text default 'player',
  p_hold_sec   integer default 90
) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.room_members
     set role = p_role, nickname = p_nick, last_seen = now(),
         held_until = now() + make_interval(secs => greatest(p_hold_sec, 0))
   where code = p_code and client_id = p_client;

  if not found then
    insert into public.room_members(code, client_id, role, nickname, last_seen, held_until)
    values (p_code, p_client, p_role, p_nick, now(),
            now() + make_interval(secs => greatest(p_hold_sec, 0)));
  end if;
end $$;

-- ---------- 3. 段位 + 评分自动匹配 ----------
-- p_tier 与房主段位一致时优先；其次按评分差排序。
create or replace function public.match_player(
  p_rating  integer default 1200,
  p_tier    text    default ''
) returns table(code text, host_nick text, ping_ms integer, tier text)
language plpgsql security definer set search_path = public as $$
begin
  return query
    select r.code, r.host_nick, 0 as ping_ms,
           coalesce(r.state->>'tier', '') as tier
      from public.rooms r
     where r.expires_at > now()
       and (r.state->>'seats') is distinct from 'full'
     order by
       case when p_tier <> '' and coalesce(r.state->>'tier','') = p_tier then 0 else 1 end,
       abs(coalesce((r.state->>'rating')::integer, 1200) - p_rating) asc
     limit 1;
end $$;

-- ---------- 4. 过期座位 / 房间清扫 ----------
-- 可由 Supabase 定时任务（pg_cron / 控制台）每分钟调用一次。
create or replace function public.sweep_expired_seats()
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  -- 清掉断线超过保留期的座位
  delete from public.room_members
   where held_until is not null and held_until < now();
  get diagnostics n = row_count;

  -- 清掉已过期房间
  delete from public.rooms where expires_at < now();
  return n;
end $$;

-- ---------- 5. 权限 ----------
grant execute on function public.claim_seat(text,text,text,text,integer) to authenticated, anon;
grant execute on function public.match_player(integer,text) to authenticated, anon;
grant execute on function public.sweep_expired_seats() to authenticated, anon;
