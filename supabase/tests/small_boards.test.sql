begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- 정답은 postgres 역할에서 꺼내 세션 설정에 담는다(사용자는 puzzles를 못 읽는다).
select set_config('t.s1', (select solution from puzzles where stage = 1), true);
select set_config('t.s7', (select solution from puzzles where stage = 7), true);
select set_config('t.ids', array['M4-2', 'M4-3', 'M6-1', 'M6-2', 'L1-2']::text, true);
select set_config('t.boards', (select array_agg(p.solution order by s.i)::text
  from unnest(current_setting('t.ids')::text[]) with ordinality s(id, i) join puzzles p on p.id = s.id), true);
-- M4-2(16칸) 자리에 81칸 판을 넣은 묶음
select set_config('t.badlen', (select array_agg(case when s.i = 1 then current_setting('t.s7') else p.solution end order by s.i)::text
  from unnest(current_setting('t.ids')::text[]) with ordinality s(id, i) join puzzles p on p.id = s.id), true);

-- 정답 표
select is((select size from puzzles where id = 'S1'), 4::smallint, 'S1은 4×4');
select is((select size from puzzles where id = 'S4'), 6::smallint, 'S4는 6×6');
select is((select size from puzzles where id = 'S7'), 9::smallint, 'S7은 9×9');
select is((select length(solution) from puzzles where id = 'M6-1'), 36, 'M6-1 정답은 36자');
select is((select count(*)::int from puzzles), 440, '스테이지 100 + 레벨 300 + 작은 판 40');
select throws_ok($$insert into puzzles (id, level, solution) values ('X', 1, repeat('1', 20))$$, '23514', null, '16/36/81자가 아닌 정답은 들어가지 않는다');

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.dev', '{"nickname":"새손님"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.dev', '{"nickname":"옛손님"}');
-- 옛손님: 예전 9×9 스테이지 1을 별 2개로 깬 기록과 승점 3
insert into stage_clears (user_id, stage, stars) values ('22222222-2222-2222-2222-222222222222', 1, 2);
update profiles set points = 3 where id = '22222222-2222-2222-2222-222222222222';

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is(submit_stage(1, current_setting('t.s1'), 3), '{"stars":3,"points_added":3,"points":3}'::jsonb, '4×4 스테이지 1 정답 16자: +3');
select throws_ok($$select submit_stage(1, current_setting('t.s7'), 3)$$, 'P0001', 'bad_input', '4×4 스테이지에 81자 판은 bad_input');
select throws_ok($$select submit_stage(7, left(current_setting('t.s7'), 16), 3)$$, 'P0001', 'bad_input', '9×9 스테이지 7에 16자 판은 bad_input');
select throws_ok($$select submit_stage(1, 'abcdefghijklmnop', 3)$$, 'P0001', 'bad_input', '숫자가 아닌 판은 bad_input');
select throws_ok($$select submit_stage(1, reverse(current_setting('t.s1')), 3)$$, 'P0001', 'wrong_board', '길이만 맞는 틀린 판은 wrong_board');
select is(submit_level(1, current_setting('t.ids')::text[], current_setting('t.boards')::text[]), '{"points_added":10,"points":13}'::jsonb, '레벨 1 연습(4×4, 4×4, 6×6, 6×6, 9×9) 통과: +10');
select throws_ok($$select submit_level(1, current_setting('t.ids')::text[], current_setting('t.badlen')::text[])$$, 'P0001', 'bad_input', '퍼즐과 길이가 다른 판이 섞이면 bad_input');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(submit_stage(1, current_setting('t.s1'), 1), '{"stars":2,"points_added":0,"points":3}'::jsonb, '기록 있는 계정이 새 퍼즐을 깨면 승점 그대로, 별은 최고값');
select is(submit_stage(1, current_setting('t.s1'), 3), '{"stars":3,"points_added":0,"points":3}'::jsonb, '별이 더 많으면 올라간다');
reset role;

select is((select array_agg(stars order by user_id) from stage_clears where stage = 1), array[3, 3]::smallint[], '스테이지 1 별 기록');

select * from finish();
rollback;
