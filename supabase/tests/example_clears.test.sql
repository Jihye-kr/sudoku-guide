begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- 정답은 postgres 역할에서 꺼내 세션 설정에 담는다(사용자는 puzzles를 못 읽는다).
select set_config('t.ids', array['L2-1', 'L2-2', 'L2-3', 'L2-4', 'L2-5']::text, true);
select set_config('t.boards', (select array_agg(p.solution order by s.i)::text
  from unnest(current_setting('t.ids')::text[]) with ordinality s(id, i) join puzzles p on p.id = s.id), true);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.dev', '{"nickname":"같이손님"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.dev', '{"nickname":"남의손님"}');
update profiles set points = 7 where id = '11111111-1111-1111-1111-111111111111';
insert into example_clears (user_id, level) values ('22222222-2222-2222-2222-222222222222', 1);

set local role anon;
select throws_ok($$select mark_example(1)$$, '42501', null, '비로그인(anon)은 mark_example을 부를 수 없다');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$select mark_example(3)$$, 'P0001', 'locked', '레벨 2를 안 했으면 레벨 3 같이 풀기는 locked');
select throws_ok($$select mark_example(7)$$, 'P0001', 'bad_input', '1..6 밖은 bad_input');
select throws_ok($$select submit_level(2, current_setting('t.ids')::text[], current_setting('t.boards')::text[])$$, 'P0001', 'locked', '레벨 1을 안 했으면 레벨 2 연습은 locked');
select is(mark_example(1), '{"points_added":0,"points":7}'::jsonb, '같이 풀기는 승점을 바꾸지 않는다');
select is(mark_example(1), '{"points_added":0,"points":7}'::jsonb, '두 번 불러도 그대로');
select is(submit_level(2, current_setting('t.ids')::text[], current_setting('t.boards')::text[]), '{"points_added":10,"points":17}'::jsonb, '레벨 1 같이 풀기만 해도 레벨 2 연습 통과: +10');
select throws_ok($$insert into example_clears (user_id, level) values ('11111111-1111-1111-1111-111111111111', 2)$$, '42501', null, '클라이언트는 직접 쓰지 못한다');
select results_eq($$select user_id::text, level::int from example_clears$$, $$values ('11111111-1111-1111-1111-111111111111', 1)$$, '다른 사용자 행은 안 보인다');
reset role;

select * from finish();
rollback;
