-- 계정, 진행도, 승점. 승점·클리어 기록은 submit_stage / submit_level만 바꾼다.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null check (nickname ~ '^[가-힣A-Za-z0-9]{2,10}$'),
  friend_code char(6) unique not null,
  points int not null default 0 check (points >= 0),
  created_at timestamptz default now()
);
create unique index profiles_nickname_lower on public.profiles (lower(nickname));

create table public.stage_clears (
  user_id uuid references public.profiles on delete cascade,
  stage smallint check (stage between 1 and 100),
  stars smallint not null check (stars between 1 and 3),
  first_cleared_at timestamptz default now(),
  primary key (user_id, stage)
);

create table public.level_clears (
  user_id uuid references public.profiles on delete cascade,
  level smallint check (level between 1 and 6),
  cleared_at timestamptz default now(),
  primary key (user_id, level)
);

-- stage가 null이면 배우기 연습 문제. 정답은 클라이언트가 읽지 못한다.
create table public.puzzles (
  id text primary key,
  level smallint not null,
  stage smallint unique,
  solution char(81) not null
);

alter table public.profiles enable row level security;
alter table public.stage_clears enable row level security;
alter table public.level_clears enable row level security;
alter table public.puzzles enable row level security;

create policy "own profile" on public.profiles for select using (auth.uid() = id);
create policy "own stage clears" on public.stage_clears for select using (auth.uid() = user_id);
create policy "own level clears" on public.level_clears for select using (auth.uid() = user_id);

-- Supabase는 기본으로 anon·authenticated에 모든 표 권한을 준다. 읽기만 남긴다.
revoke insert, update, delete, truncate, references, trigger on public.profiles, public.stage_clears, public.level_clears from anon, authenticated;
revoke all on public.puzzles from anon, authenticated;

-- 가입 트리거: 메타데이터의 닉네임으로 프로필을 만든다. 닉네임이 겹치면 unique 위반으로 가입이 실패한다.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  for attempt in 1..10 loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    if not exists (select 1 from public.profiles where friend_code = code) then
      insert into public.profiles (id, nickname, friend_code)
      values (new.id, new.raw_user_meta_data->>'nickname', code);
      return new;
    end if;
  end loop;
  raise exception 'friend_code_exhausted';
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.nickname_available(p_nickname text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from profiles where lower(nickname) = lower(p_nickname));
$$;

create function public.submit_stage(p_stage int, p_board text, p_stars int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  is_new boolean;
  best smallint;
  added int := 0;
  total int;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_stage is null or p_stage not between 1 and 100 or p_stars is null or p_stars not between 1 and 3
     or p_board is null or length(p_board) <> 81 then
    raise exception using errcode = 'P0001', message = 'bad_input';
  end if;
  if p_stage > 1 and not exists (select 1 from stage_clears where user_id = uid and stage = p_stage - 1) then
    raise exception using errcode = 'P0001', message = 'locked';
  end if;
  if not exists (select 1 from puzzles where stage = p_stage and solution::text = p_board) then
    raise exception using errcode = 'P0001', message = 'wrong_board';
  end if;

  insert into stage_clears (user_id, stage, stars) values (uid, p_stage, p_stars)
  on conflict (user_id, stage) do update set stars = greatest(stage_clears.stars, excluded.stars)
  returning stars, (xmax = 0) into best, is_new;

  if is_new then added := 3; end if;
  update profiles set points = points + added where id = uid returning points into total;
  return jsonb_build_object('stars', best, 'points_added', added, 'points', total);
end $$;

create function public.submit_level(p_level int, p_puzzle_ids text[], p_boards text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  added int := 0;
  total int;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_level is null or p_level not between 1 and 6
     or cardinality(p_puzzle_ids) is distinct from 5 or cardinality(p_boards) is distinct from 5
     or (select count(distinct x) from unnest(p_puzzle_ids) x) <> 5
     or (select count(*) from puzzles where id = any(p_puzzle_ids) and level = p_level and stage is null) <> 5 then
    raise exception using errcode = 'P0001', message = 'bad_input';
  end if;
  if (select count(*) from unnest(p_puzzle_ids, p_boards) as s(id, board)
      join puzzles p on p.id = s.id and p.solution::text = s.board) <> 5 then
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

-- Supabase는 public 함수에 anon·authenticated 실행 권한을 기본으로 준다. 필요한 것만 다시 연다.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.nickname_available(text) from public, anon, authenticated;
revoke all on function public.submit_stage(int, text, int) from public, anon, authenticated;
revoke all on function public.submit_level(int, text[], text[]) from public, anon, authenticated;
grant execute on function public.nickname_available(text) to anon, authenticated;
grant execute on function public.submit_stage(int, text, int) to authenticated;
grant execute on function public.submit_level(int, text[], text[]) to authenticated;
