begin;
create extension if not exists pgtap with schema extensions;
-- 로컬에 남은 데이터와 섞이지 않게 비우고 시작한다(트랜잭션이라 끝나면 되돌아간다)
delete from auth.users;
select plan(28);

-- 테스트 데이터: 정답을 세션 설정에 담아 두고 사용자 역할에서 꺼내 쓴다(사용자는 puzzles를 못 읽는다).
select set_config('t.s1', (select solution from puzzles where stage = 1), true);
select set_config('t.s3', (select solution from puzzles where stage = 3), true);
select set_config('t.l1ids', (select array_agg(id order by id)::text from (select id from puzzles where level = 1 and stage is null order by id limit 5) x), true);
select set_config('t.l1boards', (select array_agg(p.solution::text order by p.id)::text from puzzles p where p.id = any(current_setting('t.l1ids')::text[])), true);
select set_config('t.l3ids', (select array_agg(id order by id)::text from (select id from puzzles where level = 3 and stage is null order by id limit 5) x), true);
select set_config('t.l3boards', (select array_agg(p.solution::text order by p.id)::text from puzzles p where p.id = any(current_setting('t.l3ids')::text[])), true);
select set_config('t.wrong', (case left(current_setting('t.s1'), 1) when '1' then '2' else '1' end) || substr(current_setting('t.s1'), 2), true);  -- 첫 칸만 바꾼 판

-- 가입
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.dev', '{"nickname":"지혜"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.dev', '{"nickname":"jihye"}');

select is((select count(*)::int from profiles), 2, '가입하면 프로필이 생긴다');
select is((select nickname from profiles where id = '11111111-1111-1111-1111-111111111111'), '지혜', '닉네임은 메타데이터에서');
select ok((select bool_and(friend_code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$') from profiles), '친구 코드는 정해진 글자 6자');
select is((select points from profiles where id = '11111111-1111-1111-1111-111111111111'), 0, '승점은 0에서 시작');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('33333333-3333-3333-3333-333333333333', 'c@test.dev', '{"nickname":"JiHye"}')$$,
  '23505', null, '닉네임이 대소문자만 달라도 가입 실패');

-- 비로그인(anon)
set local role anon;
set local request.jwt.claims to '{}';
select is(nickname_available('지혜'), false, 'anon: 가입한 닉네임은 쓸 수 없다');
select is(nickname_available('JIHYE'), false, 'anon: 대소문자 무시');
select is(nickname_available('새이름'), true, 'anon: 없는 닉네임은 쓸 수 있다');
select throws_ok($$select submit_stage(1, current_setting('t.s1'), 3)$$, '42501', null, 'anon은 submit_stage를 실행할 수 없다');
reset role;

-- authenticated이지만 사용자 없음(토큰에 sub 없음)
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated"}';
select throws_ok($$select submit_stage(1, current_setting('t.s1'), 3)$$, 'P0001', 'not_signed_in', '사용자 없으면 not_signed_in');
reset role;

-- 사용자 A
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(submit_stage(1, current_setting('t.s1'), 2), '{"stars":2,"points_added":3,"points":3}'::jsonb, '스테이지 1 첫 클리어: +3');
select is(submit_stage(1, current_setting('t.s1'), 3), '{"stars":3,"points_added":0,"points":3}'::jsonb, '다시 깨면 별만 올라가고 승점 없음');
select is(submit_stage(1, current_setting('t.s1'), 1), '{"stars":3,"points_added":0,"points":3}'::jsonb, '별은 최고 기록 유지');
select throws_ok($$select submit_stage(3, current_setting('t.s3'), 3)$$, 'P0001', 'locked', '스테이지 2를 안 깨면 3은 locked');
select throws_ok($$select submit_stage(1, current_setting('t.wrong'), 3)$$, 'P0001', 'wrong_board', '틀린 판은 wrong_board');
select throws_ok($$select submit_stage(1, current_setting('t.s1'), 4)$$, 'P0001', 'bad_input', '별 4는 bad_input');
select throws_ok($$select submit_stage(1, left(current_setting('t.s1'), -1), 3)$$, 'P0001', 'bad_input', '한 칸 모자란 판은 bad_input');
select is((select points from profiles), 3, '실패한 제출 뒤에도 승점 3');

select is(submit_level(1, current_setting('t.l1ids')::text[], current_setting('t.l1boards')::text[]), '{"points_added":10,"points":13}'::jsonb, '레벨 1 첫 통과: +10');
select is(submit_level(1, current_setting('t.l1ids')::text[], current_setting('t.l1boards')::text[]), '{"points_added":0,"points":13}'::jsonb, '레벨 다시 통과: 승점 없음');
select throws_ok(
  $$select submit_level(1, array_fill((current_setting('t.l1ids')::text[])[1], array[5]), array_fill((current_setting('t.l1boards')::text[])[1], array[5]))$$,
  'P0001', 'bad_input', '같은 아이디 5번은 bad_input');
select throws_ok($$select submit_level(3, current_setting('t.l3ids')::text[], current_setting('t.l3boards')::text[])$$, 'P0001', 'locked', '레벨 2를 안 통과하면 3은 locked');

-- 직접 쓰기는 막힌다
select throws_ok($$update profiles set points = 999$$, '42501', null, 'profiles를 직접 고칠 수 없다');
select throws_ok($$insert into stage_clears (user_id, stage, stars) values ('11111111-1111-1111-1111-111111111111', 2, 3)$$, '42501', null, 'stage_clears에 직접 넣을 수 없다');
select throws_ok($$select * from puzzles$$, '42501', null, '정답 테이블은 읽을 수 없다');
select is((select points from profiles), 13, '직접 쓰기 시도 뒤에도 승점 13');
reset role;

-- 사용자 B는 A의 기록을 못 본다
set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from stage_clears), 0, '다른 사람의 stage_clears는 보이지 않는다');
select is((select count(*)::int from profiles), 1, '프로필은 자기 것만 보인다');
reset role;

select * from finish();
rollback;
