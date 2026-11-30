-- PG17의 MAINTAIN 등 남은 권한을 걷어내고 읽기만 허용한다
revoke all on public.profiles, public.stage_clears, public.level_clears from anon, authenticated;
grant select on public.profiles, public.stage_clears, public.level_clears to anon, authenticated;

alter function public.nickname_available(text) set search_path = public, pg_temp;
alter function public.submit_stage(int, text, int) set search_path = public, pg_temp;
alter function public.submit_level(int, text[], text[]) set search_path = public, pg_temp;
