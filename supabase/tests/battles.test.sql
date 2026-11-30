begin;
create extension if not exists pgtap with schema extensions;
-- 로컬에 남은 데이터와 섞이지 않게 비우고 시작한다(트랜잭션이라 끝나면 되돌아간다)
delete from auth.users;
select plan(55);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test.dev', '{"nickname":"에이"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@test.dev', '{"nickname":"비비"}'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'c@test.dev', '{"nickname":"씨씨"}');
insert into friendships (requester, addressee, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'accepted');

-- ===== 신청 =====
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select throws_ok($$select challenge('cccccccc-cccc-cccc-cccc-cccccccccccc', 1)$$, 'P0001', 'not_friends', '친구 아니면 신청 못 함');
select throws_ok($$select challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 7)$$, 'P0001', 'bad_input', '레벨 7은 bad_input');
select isnt(set_config('t.b1', challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 2)::text, true), null, 'A→B 신청');
select throws_ok($$select challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$$, 'P0001', 'busy', '진행 중이면 다시 신청 못 함');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select throws_ok($$select challenge('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1)$$, 'P0001', 'busy', '받은 신청이 있어도 busy');
select is((select count(*)::int from battles), 1, 'B는 자기 대결을 본다');
select ok((select puzzle is null and level = 2 from battles), '수락 전엔 퍼즐을 볼 수 없다');
select throws_ok($$select * from battle_boards$$, '42501', null, '판 표는 못 읽는다');
select throws_ok($$select * from battle_puzzles$$, '42501', null, '정답 표는 못 읽는다');
reset role;
select is(
  (select count(*)::int from pg_attribute where attrelid = 'public.battles'::regclass and attname ilike '%solution%' and not attisdropped),
  0, 'battles에는 정답 칸이 없다');

set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}';
select is((select count(*)::int from battles), 0, '남의 대결은 안 보인다');
reset role;

-- ===== 만료 =====
update battles set created_at = now() - interval '61 seconds' where id = current_setting('t.b1')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(respond_battle(current_setting('t.b1')::uuid, true), 'expired', '60초 지나면 수락 못 함');
select is((select status from battles where id = current_setting('t.b1')::uuid), 'expired', '상태 expired');
reset role;

-- ===== 거절·취소 =====
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select set_config('t.b2', challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)::text, true);
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(respond_battle(current_setting('t.b2')::uuid, false), 'declined', 'B 거절');
select is((select status from battles where id = current_setting('t.b2')::uuid), 'declined', '상태 declined');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select throws_ok($$select challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$$, 'P0001', 'too_soon', '거절당한 직후엔 다시 신청 못 함');
reset role;
update battles set ended_at = now() - interval '11 seconds' where id = current_setting('t.b2')::uuid;

set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select set_config('t.b3', challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)::text, true);
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select throws_ok(format('select cancel_battle(%L)', current_setting('t.b3')), 'P0001', 'not_found', '받은 사람은 취소 못 함');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select lives_ok(format('select cancel_battle(%L)', current_setting('t.b3')), '보낸 사람이 취소');
select is((select status from battles where id = current_setting('t.b3')::uuid), 'cancelled', '상태 cancelled');
select throws_ok($$select challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$$, 'P0001', 'too_soon', '취소 직후엔 다시 신청 못 함');
reset role;
update battles set ended_at = now() - interval '11 seconds' where id = current_setting('t.b3')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';

-- ===== 수락 =====
select set_config('t.b4', challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)::text, true);
select battle_ping(current_setting('t.b4')::uuid);
reset role;
select is((select seen_at from battle_boards where battle_id = current_setting('t.b4')::uuid and user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  null, '수락 전 신호는 들어온 것으로 치지 않는다');
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(respond_battle(current_setting('t.b4')::uuid, true), 'active', 'B 수락');
select ok((select status = 'active' and starts_at = accepted_at + interval '3 seconds' from battles where id = current_setting('t.b4')::uuid),
  '수락 3초 뒤 시작');
select ok((select puzzle like '%0%' from battles where id = current_setting('t.b4')::uuid), '수락하면 퍼즐이 보인다');
reset role;

-- ===== 접속 =====
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select lives_ok($$select app_ping()$$, 'A 신호');
select is((select online from online_friends() where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), false, 'B는 아직 접속 안 함');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select app_ping();
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is((select online from online_friends() where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), true, 'B 신호 뒤 접속 중');
select is((select count(*)::int from online_friends() where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'), 0, '친구 아닌 C는 없다');
select throws_ok(
  $$insert into battles (challenger, opponent, level, puzzle_id, puzzle, blanks, status) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1, 'B1-1', repeat('0', 81), 81, 'active')$$,
  '42501', null, '대결 표에 직접 넣을 수 없다');
reset role;

-- ===== 진행 =====
create function pg_temp.blank(n int) returns int language sql as $$
  select (array_agg(i - 1 order by i))[n] from generate_series(1, 81) i
  where substr(current_setting('t.pz'), i, 1) = '0' $$;
create function pg_temp.digit(c int) returns int language sql as $$ select substr(current_setting('t.sol'), c + 1, 1)::int $$;
-- A·B 사이 진행 중인 대결을 바로 만든다(시작 5초 지남, 둘 다 방금 신호)
create function pg_temp.newb() returns uuid language plpgsql as $$
declare i uuid; pz battle_puzzles;
begin
  select * into pz from battle_puzzles where id = 'B1-1';
  insert into battles (challenger, opponent, level, puzzle_id, puzzle, blanks, status, accepted_at, starts_at)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1, pz.id, pz.puzzle, 10, 'active', now(), now() - interval '5 seconds')
  returning id into i;
  insert into battle_boards (battle_id, user_id, board, seen_at) values
    (i, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', pz.puzzle, now()), (i, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', pz.puzzle, now());
  return i;
end $$;
select set_config('t.sol', (select p.solution from battles b join battle_puzzles p on p.id = b.puzzle_id where b.id = current_setting('t.b4')::uuid), true);
select set_config('t.pz', (select puzzle from battles where id = current_setting('t.b4')::uuid), true);
select set_config('t.c0', pg_temp.blank(1)::text, true);
select set_config('t.d0', pg_temp.digit(pg_temp.blank(1))::text, true);
select set_config('t.w0', (pg_temp.digit(pg_temp.blank(1)) % 9 + 1)::text, true);

set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is(play(current_setting('t.b4')::uuid, current_setting('t.c0')::int, current_setting('t.d0')::int)->>'result', 'not_started', '시작 전엔 둘 수 없다');
reset role;
update battles set starts_at = now() - interval '5 seconds' where id = current_setting('t.b4')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is(play(current_setting('t.b4')::uuid, current_setting('t.c0')::int, current_setting('t.w0')::int)->>'result', 'wrong', '틀린 숫자');
reset role;
select is((select lock_until from battle_boards where battle_id = current_setting('t.b4')::uuid and user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  now() + interval '10 seconds', '틀리면 10초 잠금');
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is(play(current_setting('t.b4')::uuid, current_setting('t.c0')::int, current_setting('t.d0')::int)->>'result', 'locked', '잠긴 동안은 맞는 숫자도 거부');
reset role;
update battle_boards set lock_until = now() - interval '1 second' where battle_id = current_setting('t.b4')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is(play(current_setting('t.b4')::uuid, current_setting('t.c0')::int, current_setting('t.d0')::int) - 'status' - 'winner',
  '{"result":"correct","filled":1}'::jsonb, '맞는 숫자');
select is((select challenger_filled::int from battles where id = current_setting('t.b4')::uuid), 1, '진행률이 공개 행에 반영');
select throws_ok(format('select play(%L, %s, %s)', current_setting('t.b4'), current_setting('t.c0'), current_setting('t.d0')), 'P0001', 'bad_input', '채운 칸에 다시');
select throws_ok(format('select play(%L, %s, 0)', current_setting('t.b4'), pg_temp.blank(2)), 'P0001', 'bad_input', '숫자 0');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is((select (s->'me'->>'board', (s->'opp'->>'filled')::int)::text from battle_state(current_setting('t.b4')::uuid) s),
  (current_setting('t.pz'), 1)::text, 'B의 판은 그대로, 상대 진행 1');
select ok((select not (s::text like '%' || current_setting('t.sol') || '%') and not s ? 'solution' from battle_state(current_setting('t.b4')::uuid) s), '응답에 정답 없음');
select battle_ping(current_setting('t.b4')::uuid); -- B도 대결 화면에 들어왔다
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
do $$ begin
  for n in 2 .. (select blanks from battles where id = current_setting('t.b4')::uuid) loop
    perform play(current_setting('t.b4')::uuid, pg_temp.blank(n), pg_temp.digit(pg_temp.blank(n)));
  end loop;
end $$;
select is((select (status, winner, end_reason)::text from battles where id = current_setting('t.b4')::uuid),
  ('finished', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'solved')::text, '다 채우면 A 승리');
reset role;
select is((select array_agg(points order by nickname) from profiles where nickname in ('에이', '비비')), array[5, 30], '승 +30, 패 +5');

set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(play(current_setting('t.b4')::uuid, current_setting('t.c0')::int, current_setting('t.d0')::int)->>'result', 'over', '끝난 뒤엔 둘 수 없다');
select is(forfeit(current_setting('t.b4')::uuid)->>'result', 'over', '끝난 뒤 포기는 아무 일 없음');
reset role;
select is((select array_agg(points order by nickname) from profiles where nickname in ('에이', '비비')), array[5, 30], '승점 그대로');

-- 포기
select set_config('t.b5', pg_temp.newb()::text, true);
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(forfeit(current_setting('t.b5')::uuid)->>'result', 'forfeit', 'B 포기');
reset role;
select is((select array_agg(points order by nickname) from profiles where nickname in ('에이', '비비')), array[5, 60], '포기: 상대 +30, 나 0');

-- 끊김
select set_config('t.b6', pg_temp.newb()::text, true);
update battle_boards set seen_at = now() - interval '61 seconds' where battle_id = current_setting('t.b6')::uuid and user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is(claim_disconnect(current_setting('t.b6')::uuid)->>'result', 'won', '상대가 60초 끊기면 승리');
reset role;
select set_config('t.b7', pg_temp.newb()::text, true);
update battle_boards set seen_at = null where battle_id = current_setting('t.b7')::uuid and user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select throws_ok(format('select claim_disconnect(%L)', current_setting('t.b7')), 'P0001', 'not_yet', '들어온 적 없는 상대는 끊김 승리 아님');
reset role;
update battles set status = 'void' where id = current_setting('t.b7')::uuid;

-- 둘 다 끊김, 안 들어옴, 30분
select set_config('t.b8', pg_temp.newb()::text, true);
update battle_boards set seen_at = now() - interval '61 seconds' where battle_id = current_setting('t.b8')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is((select s->>'status' || '/' || (s->>'end_reason') from battle_state(current_setting('t.b8')::uuid) s), 'void/both_left', '둘 다 끊기면 무효');
reset role;
select set_config('t.b9', pg_temp.newb()::text, true);
update battles set starts_at = now() - interval '61 seconds' where id = current_setting('t.b9')::uuid;
update battle_boards set seen_at = null where battle_id = current_setting('t.b9')::uuid and user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is((select s->>'status' || '/' || (s->>'end_reason') from battle_state(current_setting('t.b9')::uuid) s), 'void/no_show', '안 들어오면 무효');
reset role;
select set_config('t.b10', pg_temp.newb()::text, true);
update battles set starts_at = now() - interval '31 minutes' where id = current_setting('t.b10')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is((select s->>'status' || '/' || (s->>'end_reason') from battle_state(current_setting('t.b10')::uuid) s), 'void/timeout', '30분 지나면 무효');
reset role;
-- 둘 다 나갔다가 한 사람이 먼저 돌아와 신호를 보내도 무효
select set_config('t.b11', pg_temp.newb()::text, true);
update battle_boards set seen_at = now() - interval '5 minutes' where battle_id = current_setting('t.b11')::uuid;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select battle_ping(current_setting('t.b11')::uuid);
select is((select s->>'status' || '/' || (s->>'end_reason') from battle_state(current_setting('t.b11')::uuid) s), 'void/both_left', '먼저 돌아와 신호를 보내도 둘 다 끊긴 대결은 무효');
select is(claim_disconnect(current_setting('t.b11')::uuid)->>'result', 'over', '끊김 승리를 가져갈 수 없다');
reset role;
-- 상대가 한 번도 들어오지 않았는데 다 풀면 무효
select set_config('t.b12', pg_temp.newb()::text, true);
update battle_boards set seen_at = null where battle_id = current_setting('t.b12')::uuid and user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select set_config('t.sol12', (select solution from battle_puzzles where id = 'B1-1'), true);
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
do $$ declare pz text := (select puzzle from battles where id = current_setting('t.b12')::uuid); begin
  for i in 1 .. 81 loop
    if substr(pz, i, 1) = '0' then perform play(current_setting('t.b12')::uuid, i - 1, substr(current_setting('t.sol12'), i, 1)::int); end if;
  end loop;
end $$;
select is((select status || '/' || end_reason from battles where id = current_setting('t.b12')::uuid), 'void/no_show', '들어오지 않은 상대에게 이기면 무효');
reset role;
select is((select array_agg(points order by nickname) from profiles where nickname in ('에이', '비비')), array[5, 90], '무효는 승점 없음');

select * from finish();
rollback;
