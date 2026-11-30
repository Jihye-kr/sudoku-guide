begin;
create extension if not exists pgtap with schema extensions;
-- 로컬에 남은 데이터와 섞이지 않게 비우고 시작한다(트랜잭션이라 끝나면 되돌아간다)
delete from auth.users;
select plan(30);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test.dev', '{"nickname":"에이"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@test.dev', '{"nickname":"비비"}'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'c@test.dev', '{"nickname":"씨씨"}');
update profiles set points = 7 where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
-- 사용자 역할은 남의 친구 코드를 못 읽으므로 미리 꺼내 둔다
select set_config('t.a', (select friend_code from profiles where nickname = '에이'), true);
select set_config('t.b', (select friend_code from profiles where nickname = '비비'), true);

-- 함수 정의 확인
select is(
  (select array_agg(attname::text order by attnum) from pg_attribute
   where attrelid = 'public.friendships'::regclass and attnum > 0 and not attisdropped),
  array['requester', 'addressee', 'status', 'created_at'], 'friendships 칸');

-- A
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is(request_friend('  ' || lower(current_setting('t.b')) || ' '), 'sent', '소문자·공백 코드로 요청');
select throws_ok($$select request_friend(current_setting('t.b'))$$, 'P0001', 'already_requested', '같은 요청 두 번');
select throws_ok($$select request_friend(current_setting('t.a'))$$, 'P0001', 'self', '내 코드');
select throws_ok($$select request_friend('ZZZZZZ')$$, 'P0001', 'not_found', '없는 코드');
select is((select state from friend_list() where nickname = '비비'), 'outgoing', 'A가 보기에 B는 outgoing');
select is((select points from friend_list() where nickname = '비비'), null, '친구가 되기 전엔 승점을 볼 수 없다');
select throws_ok($$select * from friendships$$, '42501', null, 'friendships를 읽을 수 없다');
select throws_ok(
  $$insert into friendships values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'accepted', now())$$,
  '42501', null, 'friendships에 직접 넣을 수 없다');
reset role;

-- B가 A 코드로 요청 → 바로 친구
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';
select is((select state from friend_list() where nickname = '에이'), 'incoming', 'B가 보기에 A는 incoming');
select is((select points from friend_list() where nickname = '에이'), null, '받은 요청의 승점도 볼 수 없다');
select is(request_friend(current_setting('t.a')), 'accepted', '서로 요청하면 바로 친구');
select throws_ok($$select request_friend(current_setting('t.a'))$$, 'P0001', 'already_friends', '이미 친구');
select throws_ok($$select cancel_request('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$, 'P0001', 'not_found', '친구가 된 뒤엔 요청 취소로 끊을 수 없다');
reset role;
select is((select count(*)::int from friendships), 1, '두 사람 사이엔 한 줄');

-- A의 목록: 나 + B, C 없음, 승점순, 코드·이메일 없음
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select results_eq(
  $$select nickname, points, state from friend_list()$$,
  $$values ('비비'::text, 7, 'friend'::text), ('에이', 0, 'me')$$, 'A의 목록은 나와 B, 승점순');
select is(
  (select array_agg(a.attname::text order by a.attnum) from pg_proc p
   cross join lateral unnest(p.proargnames, p.proargmodes) with ordinality as a(attname, mode, attnum)
   where p.proname = 'friend_list' and a.mode = 't'),
  array['id', 'nickname', 'points', 'state'], 'friend_list는 id, nickname, points, state만');
reset role;

-- C → A 요청, A가 거절
set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccccc-cccc-cccc-cccc-cccccccccccc","role":"authenticated"}';
select is(request_friend(current_setting('t.a')), 'sent', 'C가 A에게 요청');
select is((select state from friend_list() where nickname = '에이'), 'outgoing', 'C가 보기에 A는 outgoing');
select is((select count(*)::int from friend_list() where nickname = '비비'), 0, 'C에겐 B가 안 보인다');
select lives_ok($$select cancel_request('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$, 'C가 보낸 요청 취소');
select is(request_friend(current_setting('t.a')), 'sent', '취소 뒤 다시 요청');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select is((select state from friend_list() where nickname = '씨씨'), 'incoming', 'A가 보기에 C는 incoming');
select lives_ok($$select respond_friend('cccccccc-cccc-cccc-cccc-cccccccccccc', false)$$, 'A가 C 거절');
select is((select count(*)::int from friend_list() where nickname = '씨씨'), 0, '거절하면 사라진다');
select throws_ok($$select respond_friend('cccccccc-cccc-cccc-cccc-cccccccccccc', true)$$, 'P0001', 'not_found', '없는 요청엔 응답 못 함');

-- 친구 끊기
select lives_ok($$select remove_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$, 'A가 B와 끊기');
select is((select count(*)::int from friend_list()), 1, '끊으면 나만 남는다');
select throws_ok($$select remove_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$, 'P0001', 'not_found', '다시 끊으면 not_found');
reset role;

-- 비로그인
set local role anon;
set local request.jwt.claims to '{}';
select throws_ok($$select request_friend('ZZZZZZ')$$, '42501', null, 'anon은 요청할 수 없다');
reset role;

select * from finish();
rollback;
