-- 친구 대결. 상태·판정·승점은 아래 함수만 바꾼다. 시간 만료는 예약 작업 없이 settle_battle()이 그때그때 처리한다.

-- 앱 접속 신호(친구에게 "접속 중"을 보여줄 때만 쓴다)
create table public.app_presence (
  user_id uuid primary key references public.profiles on delete cascade,
  seen_at timestamptz not null default now()
);

-- 참가자 두 사람이 읽는 공개 행. 정답·각자의 판은 여기에 두지 않는다.
create table public.battles (
  id uuid primary key default gen_random_uuid(),
  challenger uuid not null references public.profiles on delete cascade,
  opponent uuid not null references public.profiles on delete cascade,
  level smallint not null check (level between 1 and 6),
  puzzle_id text not null references public.battle_puzzles,
  puzzle char(81), -- 주어진 숫자만. 수락하기 전엔 null(미리 보지 못하게)
  blanks smallint not null,
  status text not null default 'invited'
    check (status in ('invited', 'active', 'finished', 'void', 'declined', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  starts_at timestamptz,
  ended_at timestamptz,
  winner uuid references public.profiles on delete set null,
  end_reason text check (end_reason in ('solved', 'forfeit', 'disconnect', 'timeout', 'both_left', 'no_show')),
  challenger_filled smallint not null default 0,
  opponent_filled smallint not null default 0,
  check (challenger <> opponent)
);
create index battles_challenger on public.battles (challenger, status);
create index battles_opponent on public.battles (opponent, status);

-- 사람별 판(맞힌 숫자만), 잠금, 대결 화면 신호. 본인도 직접 읽지 못하고 battle_state()로 받는다.
create table public.battle_boards (
  battle_id uuid references public.battles on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  board char(81) not null,
  lock_until timestamptz,
  seen_at timestamptz,
  primary key (battle_id, user_id)
);

alter table public.app_presence enable row level security;
alter table public.battles enable row level security;
alter table public.battle_boards enable row level security;
revoke all on public.app_presence, public.battles, public.battle_boards from anon, authenticated;
grant select on public.battles to authenticated;
create policy "participants" on public.battles for select using (auth.uid() in (challenger, opponent));

-- Realtime: 참가자에게 진행률·상태 변화를 보낸다
alter table public.battles replica identity full;
alter publication supabase_realtime add table public.battles;

-- 시각이 지나 바뀌어야 할 상태를 반영하고, 잠근 행을 돌려준다(없으면 null).
create function public.settle_battle(p_id uuid) returns public.battles
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  b battles;
  seen_c timestamptz;
  seen_o timestamptz;
begin
  select * into b from battles where id = p_id for update;
  if not found then return null; end if;
  if b.status = 'invited' and b.created_at < now() - interval '60 seconds' then
    update battles set status = 'expired', ended_at = now() where id = p_id returning * into b;
  elsif b.status = 'active' then
    select seen_at into seen_c from battle_boards where battle_id = p_id and user_id = b.challenger;
    select seen_at into seen_o from battle_boards where battle_id = p_id and user_id = b.opponent;
    if b.starts_at < now() - interval '30 minutes' then
      update battles set status = 'void', end_reason = 'timeout', ended_at = now() where id = p_id returning * into b;
    elsif b.starts_at < now() - interval '60 seconds' and (seen_c is null or seen_o is null) then
      update battles set status = 'void', end_reason = 'no_show', ended_at = now() where id = p_id returning * into b;
    elsif seen_c < now() - interval '60 seconds' and seen_o < now() - interval '60 seconds' then
      update battles set status = 'void', end_reason = 'both_left', ended_at = now() where id = p_id returning * into b;
    end if;
  end if;
  return b;
end $$;

create function public.app_ping() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  insert into app_presence (user_id) values (auth.uid())
  on conflict (user_id) do update set seen_at = now();
end $$;

create function public.online_friends() returns table (id uuid, online boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  return query
  select f.other, coalesce(a.seen_at > now() - interval '45 seconds', false)
  from (select case when requester = uid then addressee else requester end as other
        from friendships where status = 'accepted' and (requester = uid or addressee = uid)) f
  left join app_presence a on a.user_id = f.other;
end $$;

create function public.challenge(p_friend uuid, p_level int) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  pz battle_puzzles;
  open_id uuid;
  new_id uuid;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  if p_level is null or p_level not between 1 and 6 then raise exception using errcode = 'P0001', message = 'bad_input'; end if;
  if not exists (select 1 from friendships where status = 'accepted'
                 and ((requester = uid and addressee = p_friend) or (requester = p_friend and addressee = uid))) then
    raise exception using errcode = 'P0001', message = 'not_friends';
  end if;
  -- 두 사람에 대한 신청을 하나씩 처리한다(동시에 서로 신청해도 하나만 들어가게). id 순서로 잠가 교착을 피한다.
  perform pg_advisory_xact_lock(hashtextextended(x::text, 0)) from unnest(array[uid, p_friend]) x order by x;
  -- 두 사람의 열린 대결을 먼저 시각으로 정리한 뒤 남아 있으면 busy
  for open_id in select id from battles where status in ('invited', 'active')
                 and (challenger in (uid, p_friend) or opponent in (uid, p_friend)) loop
    perform settle_battle(open_id);
  end loop;
  if exists (select 1 from battles where status in ('invited', 'active')
             and (challenger in (uid, p_friend) or opponent in (uid, p_friend))) then
    raise exception using errcode = 'P0001', message = 'busy';
  end if;

  select * into pz from battle_puzzles where level = p_level order by random() limit 1;
  insert into battles (challenger, opponent, level, puzzle_id, blanks)
  values (uid, p_friend, p_level, pz.id, length(pz.puzzle) - length(replace(pz.puzzle, '0', '')))
  returning id into new_id;
  insert into battle_boards (battle_id, user_id, board) values (new_id, uid, pz.puzzle), (new_id, p_friend, pz.puzzle);
  return new_id;
end $$;

create function public.cancel_battle(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare b battles;
begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  b := settle_battle(p_id);
  if b.id is null or b.challenger <> auth.uid() or b.status <> 'invited' then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  update battles set status = 'cancelled', ended_at = now() where id = p_id;
end $$;

-- 'active' | 'declined' | 'expired'. 만료는 오류로 올리지 않는다(올리면 만료 처리도 되돌아간다).
create function public.respond_battle(p_id uuid, p_accept boolean) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare b battles;
begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  b := settle_battle(p_id);
  if b.id is null or b.opponent <> auth.uid() then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  if b.status = 'expired' then return 'expired'; end if;
  if b.status <> 'invited' then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  if p_accept then
    -- 수락하는 사이 다른 대결이 시작됐으면(동시에 들어온 신청) 받지 않는다
    if exists (select 1 from battles where status = 'active' and id <> p_id
               and (challenger in (b.challenger, b.opponent) or opponent in (b.challenger, b.opponent))) then
      raise exception using errcode = 'P0001', message = 'busy';
    end if;
    update battles set status = 'active', accepted_at = now(), starts_at = now() + interval '3 seconds',
      puzzle = (select puzzle from battle_puzzles where id = b.puzzle_id) where id = p_id;
    return 'active';
  end if;
  update battles set status = 'declined', ended_at = now() where id = p_id;
  return 'declined';
end $$;

revoke all on function public.settle_battle(uuid) from public, anon, authenticated;
revoke all on function public.app_ping() from public, anon, authenticated;
revoke all on function public.online_friends() from public, anon, authenticated;
revoke all on function public.challenge(uuid, int) from public, anon, authenticated;
revoke all on function public.cancel_battle(uuid) from public, anon, authenticated;
revoke all on function public.respond_battle(uuid, boolean) from public, anon, authenticated;
grant execute on function public.app_ping() to authenticated;
grant execute on function public.online_friends() to authenticated;
grant execute on function public.challenge(uuid, int) to authenticated;
grant execute on function public.cancel_battle(uuid) to authenticated;
grant execute on function public.respond_battle(uuid, boolean) to authenticated;

-- ===== 진행 =====

-- 한 번만 끝낸다(active일 때만). 승자 +30, 먼저 풀어서 진 사람 +5, 포기·끊김으로 진 사람 0.
create function public.end_battle(p_id uuid, p_winner uuid, p_reason text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare b battles;
begin
  update battles set status = 'finished', winner = p_winner, end_reason = p_reason, ended_at = now()
  where id = p_id and status = 'active' returning * into b;
  if not found then return false; end if;
  update profiles set points = points + 30 where id = p_winner;
  if p_reason = 'solved' then
    update profiles set points = points + 5 where id = case when b.challenger = p_winner then b.opponent else b.challenger end;
  end if;
  return true;
end $$;

create function public.battle_state(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  b battles;
  mine battle_boards;
  theirs battle_boards;
  opp uuid;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  b := settle_battle(p_id);
  if b.id is null or uid not in (b.challenger, b.opponent) then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  opp := case when uid = b.challenger then b.opponent else b.challenger end;
  select * into mine from battle_boards where battle_id = p_id and user_id = uid;
  select * into theirs from battle_boards where battle_id = p_id and user_id = opp;
  return jsonb_build_object(
    'id', b.id, 'status', b.status, 'level', b.level, 'puzzle', b.puzzle, 'blanks', b.blanks,
    'starts_at', b.starts_at, 'ended_at', b.ended_at, 'winner', b.winner, 'end_reason', b.end_reason, 'now', now(),
    'me', jsonb_build_object('board', mine.board, 'lock_until', mine.lock_until,
      'filled', case when uid = b.challenger then b.challenger_filled else b.opponent_filled end),
    'opp', jsonb_build_object('id', opp, 'nickname', (select nickname from profiles where id = opp),
      'filled', case when uid = b.challenger then b.opponent_filled else b.challenger_filled end,
      'seen_at', theirs.seen_at));
end $$;

create function public.battle_ping(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  -- 먼저 시각으로 정리한다(둘 다 끊긴 대결에 돌아온 사람이 신호로 끊김 승리를 만들지 못하게)
  if (settle_battle(p_id)).status in ('invited', 'active') then
    update battle_boards set seen_at = now() where battle_id = p_id and user_id = auth.uid();
  end if;
end $$;

create function public.play(p_id uuid, p_cell int, p_digit int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  b battles;
  mine battle_boards;
  sol text;
  n smallint;
  done boolean;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  b := settle_battle(p_id);
  if b.id is null or uid not in (b.challenger, b.opponent) then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  if b.status <> 'active' then return jsonb_build_object('result', 'over'); end if;
  if now() < b.starts_at then return jsonb_build_object('result', 'not_started'); end if;
  select * into mine from battle_boards where battle_id = p_id and user_id = uid for update;
  update battle_boards set seen_at = now() where battle_id = p_id and user_id = uid;
  if mine.lock_until > now() then return jsonb_build_object('result', 'locked', 'lock_until', mine.lock_until); end if;
  if p_cell is null or p_cell not between 0 and 80 or p_digit is null or p_digit not between 1 and 9
     or substr(mine.board, p_cell + 1, 1) <> '0' then
    raise exception using errcode = 'P0001', message = 'bad_input';
  end if;

  select solution into sol from battle_puzzles where id = b.puzzle_id;
  if substr(sol, p_cell + 1, 1)::int <> p_digit then
    update battle_boards set lock_until = now() + interval '10 seconds' where battle_id = p_id and user_id = uid;
    return jsonb_build_object('result', 'wrong', 'lock_until', now() + interval '10 seconds');
  end if;

  update battle_boards set board = overlay(board placing p_digit::text from p_cell + 1 for 1)
  where battle_id = p_id and user_id = uid returning board = sol into done;
  if uid = b.challenger then
    update battles set challenger_filled = challenger_filled + 1 where id = p_id returning challenger_filled into n;
  else
    update battles set opponent_filled = opponent_filled + 1 where id = p_id returning opponent_filled into n;
  end if;
  if done then perform end_battle(p_id, uid, 'solved'); end if;
  select * into b from battles where id = p_id;
  return jsonb_build_object('result', 'correct', 'filled', n, 'status', b.status, 'winner', b.winner);
end $$;

create function public.forfeit(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); b battles;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  b := settle_battle(p_id);
  if b.id is null or uid not in (b.challenger, b.opponent) then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  if end_battle(p_id, case when uid = b.challenger then b.opponent else b.challenger end, 'forfeit') then
    return jsonb_build_object('result', 'forfeit');
  end if;
  return jsonb_build_object('result', 'over');
end $$;

create function public.claim_disconnect(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); b battles; mine timestamptz; theirs timestamptz;
begin
  if uid is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  b := settle_battle(p_id);
  if b.id is null or uid not in (b.challenger, b.opponent) then raise exception using errcode = 'P0001', message = 'not_found'; end if;
  if b.status <> 'active' then return jsonb_build_object('result', 'over'); end if;
  select seen_at into mine from battle_boards where battle_id = p_id and user_id = uid;
  select seen_at into theirs from battle_boards where battle_id = p_id and user_id <> uid;
  if mine is null or mine < now() - interval '60 seconds' or theirs is null or theirs >= now() - interval '60 seconds' then
    raise exception using errcode = 'P0001', message = 'not_yet';
  end if;
  perform end_battle(p_id, uid, 'disconnect');
  return jsonb_build_object('result', 'won');
end $$;

revoke all on function public.end_battle(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.battle_state(uuid) from public, anon, authenticated;
revoke all on function public.battle_ping(uuid) from public, anon, authenticated;
revoke all on function public.play(uuid, int, int) from public, anon, authenticated;
revoke all on function public.forfeit(uuid) from public, anon, authenticated;
revoke all on function public.claim_disconnect(uuid) from public, anon, authenticated;
grant execute on function public.battle_state(uuid) to authenticated;
grant execute on function public.battle_ping(uuid) to authenticated;
grant execute on function public.play(uuid, int, int) to authenticated;
grant execute on function public.forfeit(uuid) to authenticated;
grant execute on function public.claim_disconnect(uuid) to authenticated;
