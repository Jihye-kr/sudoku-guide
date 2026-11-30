-- 배우기: ② 같이 풀기를 마치면 다음 레벨이 열린다. 연습 5개 통과(level_clears, +10)는 그대로.

create table public.example_clears (
  user_id uuid references public.profiles on delete cascade,
  level smallint check (level between 1 and 6),
  done_at timestamptz default now(),
  primary key (user_id, level)
);
alter table public.example_clears enable row level security;
create policy "own example clears" on public.example_clears for select using (auth.uid() = user_id);
-- 쓰기는 mark_example로만. 읽기만 남긴다.
revoke all on public.example_clears from anon, authenticated;
grant select on public.example_clears to anon, authenticated;

-- 승점은 바꾸지 않는다. 여러 번 불러도 같다.
create function public.mark_example(p_level int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  total int;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_level is null or p_level not between 1 and 6 then
    raise exception using errcode = 'P0001', message = 'bad_input';
  end if;
  if p_level > 1 and not exists (select 1 from level_clears where user_id = uid and level = p_level - 1)
     and not exists (select 1 from example_clears where user_id = uid and level = p_level - 1) then
    raise exception using errcode = 'P0001', message = 'locked';
  end if;

  insert into example_clears (user_id, level) values (uid, p_level) on conflict do nothing;
  select points into total from profiles where id = uid;
  return jsonb_build_object('points_added', 0, 'points', total);
end $$;

-- 20261201000001의 submit_level과 같고, 잠금만 "이전 레벨의 level_clears 또는 example_clears"로 넓혔다.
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
  if p_level > 1 and not exists (select 1 from level_clears where user_id = uid and level = p_level - 1)
     and not exists (select 1 from example_clears where user_id = uid and level = p_level - 1) then
    raise exception using errcode = 'P0001', message = 'locked';
  end if;

  insert into level_clears (user_id, level) values (uid, p_level) on conflict do nothing;
  if found then added := 10; end if;
  update profiles set points = points + added where id = uid returning points into total;
  return jsonb_build_object('points_added', added, 'points', total);
end $$;

revoke all on function public.mark_example(int) from public, anon, authenticated;
grant execute on function public.mark_example(int) to authenticated;
revoke all on function public.submit_level(int, text[], text[]) from public, anon, authenticated;
grant execute on function public.submit_level(int, text[], text[]) to authenticated;
