#!/usr/bin/env bash
# 서로 동시에 친구 요청하면 바로 친구가 되는지 확인한다(pgTAP은 한 트랜잭션이라 못 본다). 로컬 Supabase 필요.
set -euo pipefail
DB=${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}
A=aaaaaaaa-0000-0000-0000-00000000aace; B=bbbbbbbb-0000-0000-0000-00000000bace
q() { psql "$DB" -qtAX -v ON_ERROR_STOP=1 "$@"; }
cleanup() { q -c "delete from auth.users where id in ('$A', '$B')" >/dev/null; }
trap cleanup EXIT
cleanup
q -c "insert into auth.users (id, email, raw_user_meta_data) values ('$A', 'race-a@test.dev', '{\"nickname\":\"경주에이\"}'), ('$B', 'race-b@test.dev', '{\"nickname\":\"경주비\"}')" >/dev/null
CA=$(q -c "select friend_code from profiles where id = '$A'"); CB=$(q -c "select friend_code from profiles where id = '$B'")
as() { echo "set role authenticated; set request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}';"; }
# A의 요청을 커밋하지 않은 채 잡아 두고, 그 사이 B가 A에게 요청한다
q -c "begin; $(as $A) select request_friend('$CB'); select pg_sleep(1.5); commit;" >/dev/null &
sleep 0.5
R=$(q -c "$(as $B) select request_friend('$CA');" 2>&1 | tail -1) || true
wait
S=$(q -c "select string_agg(status, ',') from friendships where requester in ('$A', '$B')")
echo "B got: $R / rows: $S"
[ "$R" = accepted ] && [ "$S" = accepted ] && echo PASS || { echo FAIL; exit 1; }
