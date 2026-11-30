-- 대결 리뷰 수정(0006은 이미 main에 들어가 고치지 않는다).
-- 1) 퍼즐은 수락할 때 공개한다(신청 중 최대 60초 미리 보지 못하게).
-- 2) 서로 동시에 신청해도 하나만 들어가게 두 사람 단위로 직렬화하고, 수락할 때 다시 확인한다.
-- 3) 신호를 받기 전에 시각으로 정리한다(둘 다 끊긴 대결에 돌아온 사람이 끊김 승리를 만들지 못하게).

alter table public.battles alter column puzzle drop not null;
update public.battles set puzzle = null where status = 'invited';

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

  select * into pz from battle_puzzles where level = p_level order by random() limit 1;
  insert into battles (challenger, opponent, level, puzzle_id, blanks)
  values (uid, p_friend, p_level, pz.id, length(pz.puzzle) - length(replace(pz.puzzle, '0', '')))
  returning id into new_id;
  insert into battle_boards (battle_id, user_id, board) values (new_id, uid, pz.puzzle), (new_id, p_friend, pz.puzzle);
  return new_id;
end $$;

create or replace function public.respond_battle(p_id uuid, p_accept boolean) returns text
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

create or replace function public.battle_ping(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'not_signed_in'; end if;
  -- 먼저 시각으로 정리한다(둘 다 끊긴 대결에 돌아온 사람이 신호로 끊김 승리를 만들지 못하게)
  if (settle_battle(p_id)).status in ('invited', 'active') then
    update battle_boards set seen_at = now() where battle_id = p_id and user_id = auth.uid();
  end if;
end $$;
