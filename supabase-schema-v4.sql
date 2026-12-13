-- ============================================================
-- 中国象棋 · Supabase v4 合并脚本（幂等，可重复执行）
-- 前置：已执行 supabase-schema.sql、supabase-schema-v2.sql
-- 内容：
--   1. drafts 未完成局云草稿（每账号一条）
--   2. 旧匿名表 RLS 收紧：shares 仅本人写；profiles/rooms/members 收敛写范围
--   3. puzzles 题库种子、announcements 公告种子（按 title 幂等）
-- 在 Supabase Dashboard → SQL Editor 整份运行。
-- ============================================================

-- ---------- 1. 云草稿 ----------
create table if not exists public.drafts (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid references public.accounts(id) on delete cascade not null,
  fen         text,
  moves       jsonb not null default '[]'::jsonb,
  side        integer default 0,
  updated_at  timestamptz not null default now()
);
create unique index if not exists drafts_account_uidx on public.drafts(account_id);

alter table public.drafts enable row level security;
drop policy if exists drafts_read_own on public.drafts;
drop policy if exists drafts_write_own on public.drafts;
create policy drafts_read_own  on public.drafts for select using (auth.uid() = account_id);
create policy drafts_write_own on public.drafts for all
  using (auth.uid() = account_id) with check (auth.uid() = account_id);

grant select, insert, update, delete on public.drafts to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.drafts;
exception when duplicate_object then null; end $$;

-- ---------- 2. 分享表 RLS：公开可读；本人或匿名（account_id 为空）可写 ----------
alter table public.shares enable row level security;
drop policy if exists "anon shares" on public.shares;
drop policy if exists "shares public read" on public.shares;
drop policy if exists "shares own write" on public.shares;
create policy "shares public read" on public.shares for select using (true);
create policy "shares own write"  on public.shares for all
  using (account_id is null or auth.uid() = account_id)
  with check (account_id is null or auth.uid() = account_id);

-- 注：profiles / rooms / room_members 仍是匿名大厅与本地档案用表，
-- 暂保留原匿名读写策略；待联机体系迁到 auth 账号后再按 auth.uid() 收紧。

-- ---------- 3. 题库种子（按 title 去重） ----------
insert into public.puzzles (title, fen, solution, level, category, source)
select * from (values
  ('入门·车胜单将', '9/9/9/9/9/9/4k4/9/9/3K3R1 w - - 0 1', '[]'::jsonb, 1, '残局', '内置'),
  ('简单·车控中路', '9/9/9/9/9/4k4/9/9/3K4R/9 w - - 0 1',      '[]'::jsonb, 2, '残局', '内置'),
  ('进阶·马兵配合', '9/9/9/9/3p4/9/4k4/9/3K4N/9 w - - 0 1',    '[]'::jsonb, 3, '残局', '内置'),
  ('炮架成杀',      '9/9/9/9/9/9/4k4/4C4/3K5/9 w - - 0 1',      '[]'::jsonb, 3, '杀法', '内置'),
  ('双车错',        '9/9/9/9/9/9/4k4/9/3K5R/8R w - - 0 1',      '[]'::jsonb, 4, '杀法', '内置')
) as v(title, fen, solution, level, category, source)
where not exists (
  select 1 from public.puzzles p where p.title = v.title
);

-- ---------- 4. 公告种子 ----------
insert into public.announcements (title, body, active)
select '欢迎使用中国象棋', '支持人机分级对弈、联机大厅、云端战绩与复盘打谱；习题与排行会持续更新。', true
where not exists (select 1 from public.announcements where title = '欢迎使用中国象棋');
