#!/usr/bin/env bash
# 두 사람이 같은 순간 마지막 칸을 맞혀도 승자는 하나, 승점은 한 번(30 + 5)인지 확인한다. 로컬 Supabase 필요.
set -euo pipefail
DB=${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}
A=aaaaaaaa-0000-0000-0000-0000000ba77a; B=bbbbbbbb-0000-0000-0000-0000000ba77b
q() { psql "$DB" -qtAX -v ON_ERROR_STOP=1 "$@"; }
cleanup() { q -c "delete from auth.users where id in ('$A', '$B')" >/dev/null; }
trap cleanup EXIT
cleanup
q -c "insert into auth.users (id, email, raw_user_meta_data) values ('$A', 'race-a@test.dev', '{\"nickname\":\"대결에이\"}'), ('$B', 'race-b@test.dev', '{\"nickname\":\"대결비\"}')" >/dev/null
# 마지막 한 칸만 남긴 진행 중 대결
read -r ID CELL DIGIT < <(q -F' ' -c "
  with p as (select * from battle_puzzles where id = 'B1-1'),
  b as (insert into battles (challenger, opponent, level, puzzle_id, puzzle, blanks, status, accepted_at, starts_at)
        select '$A', '$B', 1, id, puzzle, 1, 'active', now(), now() - interval '5 seconds' from p returning id),
  c as (select position('0' in puzzle) - 1 as cell from p),
  bb as (insert into battle_boards (battle_id, user_id, board, seen_at)
         select b.id, u, overlay(p.solution placing '0' from c.cell + 1 for 1), now() from b, p, c, unnest(array['$A', '$B']::uuid[]) u)
  select b.id, c.cell, substr(p.solution, c.cell + 1, 1) from b, c, p")
as() { echo "set role authenticated; set request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}';"; }
q -c "begin; $(as $A) select play('$ID', $CELL, $DIGIT); select pg_sleep(1.5); commit;" >/dev/null &
sleep 0.5
RB=$(q -c "$(as $B) select play('$ID', $CELL, $DIGIT)->>'result';" | tail -1)
wait
R=$(q -c "select status || '/' || (winner = '$A') || '/' || (select sum(points) from profiles where id in ('$A', '$B')) from battles where id = '$ID'")
echo "B got: $RB / battle: $R"
[ "$RB" = over ] && [ "$R" = "finished/true/35" ] || { echo FAIL; exit 1; }

# 서로 동시에 신청하면 하나만 들어간다
q -c "insert into friendships values ('$A', '$B', 'accepted', now())" >/dev/null
q -c "begin; $(as $A) select challenge('$B', 1); select pg_sleep(1.5); commit;" >/dev/null &
sleep 0.5
RC=$( (q -c "$(as $B) select challenge('$A', 1);" 2>&1 || true) | grep -o busy || echo created)
wait
N=$(q -c "select count(*) from battles where status = 'invited' and '$A' in (challenger, opponent)")
echo "B challenge: $RC / open invites: $N"
[ "$RC" = busy ] && [ "$N" = 1 ] && echo PASS || { echo FAIL; exit 1; }
