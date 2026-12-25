-- ============================================================
-- 中国象棋 · Supabase v7 迁移脚本（幂等，可重复执行）
-- 前置：已执行 schema.sql / v2 / v4 / v5 / v6
-- 内容：
--   1. 新用户建档昵称兼容 GitHub OAuth：依次取 nickname / name / user_name / 邮箱前缀
-- 在 Supabase Dashboard → SQL Editor 整份运行。
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.accounts (id, nickname)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'nickname', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'user_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      '玩家'
    )
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
