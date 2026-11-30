begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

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
select ok((select puzzle like '%0%' and level = 2 from battles), '주어진 숫자만 있는 판, 레벨 2');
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

-- ===== 수락 =====
select set_config('t.b4', challenge('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)::text, true);
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(respond_battle(current_setting('t.b4')::uuid, true), 'active', 'B 수락');
select ok((select status = 'active' and starts_at = accepted_at + interval '3 seconds' from battles where id = current_setting('t.b4')::uuid),
  '수락 3초 뒤 시작');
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

select * from finish();
rollback;
