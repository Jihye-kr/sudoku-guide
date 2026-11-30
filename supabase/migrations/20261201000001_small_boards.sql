-- 작은 판(4×4, 6×6): 정답 길이 16/36/81, 판 크기 열. 제출 판 길이는 그 퍼즐 정답 길이와 같아야 한다.
-- 바뀐 정답은 다음 마이그레이션(20261201000002_puzzles_v2.sql)이 덮어쓴다.

alter table public.puzzles alter column solution type text;
alter table public.puzzles add column size smallint not null default 9 check (size in (4, 6, 9));
alter table public.puzzles add check (length(solution) in (16, 36, 81) and solution ~ '^[1-9]+$');
alter table public.puzzles add check (length(solution) = size * size);

create or replace function public.submit_stage(p_stage int, p_board text, p_stars int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  is_new boolean;
  best smallint;
  added int := 0;
  total int;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_stage is null or p_stage not between 1 and 100 or p_stars is null or p_stars not between 1 and 3
     or p_board is null or p_board !~ '^[0-9]+$'
     or length(p_board) is distinct from (select length(solution) from puzzles where stage = p_stage) then
    raise exception using errcode = 'P0001', message = 'bad_input';
  end if;
  if p_stage > 1 and not exists (select 1 from stage_clears where user_id = uid and stage = p_stage - 1) then
    raise exception using errcode = 'P0001', message = 'locked';
  end if;
  if not exists (select 1 from puzzles where stage = p_stage and solution = p_board) then
    raise exception using errcode = 'P0001', message = 'wrong_board';
  end if;

  insert into stage_clears (user_id, stage, stars) values (uid, p_stage, p_stars)
  on conflict (user_id, stage) do update set stars = greatest(stage_clears.stars, excluded.stars)
  returning stars, (xmax = 0) into best, is_new;

  if is_new then added := 3; end if;
  update profiles set points = points + added where id = uid returning points into total;
  return jsonb_build_object('stars', best, 'points_added', added, 'points', total);
end $$;

create or replace function public.submit_level(p_level int, p_puzzle_ids text[], p_boards text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  added int := 0;
  total int;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_level is null or p_level not between 1 and 6
     or cardinality(p_puzzle_ids) is distinct from 5 or cardinality(p_boards) is distinct from 5
     or (select count(distinct x) from unnest(p_puzzle_ids) x) <> 5
     or (select count(*) from puzzles where id = any(p_puzzle_ids) and level = p_level and stage is null) <> 5
     or (select count(*) from unnest(p_puzzle_ids, p_boards) as s(id, board)
         join puzzles p on p.id = s.id and s.board ~ '^[0-9]+$' and length(s.board) = length(p.solution)) <> 5 then
    raise exception using errcode = 'P0001', message = 'bad_input';
  end if;
  if (select count(*) from unnest(p_puzzle_ids, p_boards) as s(id, board)
      join puzzles p on p.id = s.id and p.solution = s.board) <> 5 then
    raise exception using errcode = 'P0001', message = 'wrong_board';
  end if;
  if p_level > 1 and not exists (select 1 from level_clears where user_id = uid and level = p_level - 1) then
    raise exception using errcode = 'P0001', message = 'locked';
  end if;

  insert into level_clears (user_id, level) values (uid, p_level) on conflict do nothing;
  if found then added := 10; end if;
  update profiles set points = points + added where id = uid returning points into total;
  return jsonb_build_object('points_added', added, 'points', total);
end $$;

-- create or replace는 권한을 유지하지만, 다시 못박아 둔다
revoke all on function public.submit_stage(int, text, int) from public, anon, authenticated;
revoke all on function public.submit_level(int, text[], text[]) from public, anon, authenticated;
grant execute on function public.submit_stage(int, text, int) to authenticated;
grant execute on function public.submit_level(int, text[], text[]) to authenticated;
