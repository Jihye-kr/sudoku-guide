-- 대결 작은 수정
-- 1) 같은 친구에게 거절당하거나 취소한 직후 10초는 다시 신청하지 못한다(too_soon).
-- 2) 수락 전(invited) 신호는 기록하지 않는다.
-- 3) 상대가 한 번도 들어오지 않았는데 다 풀면 승패 대신 무효(no_show).

create or replace function public.challenge(p_friend uuid, p_level int) returns uuid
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
  -- 같은 친구에게 거절당하거나 취소한 직후엔 10초 쉰다(신청·취소를 반복해 상대 화면에 모달을 계속 띄우지 않게)
  if exists (select 1 from battles where challenger = uid and opponent = p_friend
             and status in ('declined', 'cancelled') and ended_at > now() - interval '10 seconds') then
    raise exception using errcode = 'P0001', message = 'too_soon';
  end if;

  select * into pz from battle_puzzles where level = p_level order by random() limit 1;
  insert into battles (challenger, opponent, level, puzzle_id, blanks)
  values (uid, p_friend, p_level, pz.id, length(pz.puzzle) - length(replace(pz.puzzle, '0', '')))
  returning id into new_id;
  insert into battle_boards (battle_id, user_id, board) values (new_id, uid, pz.puzzle), (new_id, p_friend, pz.puzzle);
  return new_id;
end $$;

create or replace function public.battle_ping(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  -- 수락 전 신호는 받지 않는다(들어오지 않음 판정이 흐려지지 않게). 먼저 시각으로 정리한다(둘 다 끊긴 대결에 돌아온 사람이 신호로 끊김 승리를 만들지 못하게)
  if (settle_battle(p_id)).status = 'active' then
    update battle_boards set seen_at = now() where battle_id = p_id and user_id = auth.uid();
  end if;
end $$;

create or replace function public.play(p_id uuid, p_cell int, p_digit int) returns jsonb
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
  if done then
    -- 상대가 한 번도 들어오지 않았으면 지지 않는다: 무효
    if exists (select 1 from battle_boards where battle_id = p_id and user_id <> uid and seen_at is null) then
      update battles set status = 'void', end_reason = 'no_show', ended_at = now() where id = p_id and status = 'active';
    else
      perform end_battle(p_id, uid, 'solved');
    end if;
  end if;
  select * into b from battles where id = p_id;
  return jsonb_build_object('result', 'correct', 'filled', n, 'status', b.status, 'winner', b.winner);
end $$;
