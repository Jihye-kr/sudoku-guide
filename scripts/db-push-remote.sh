#!/usr/bin/env bash
# 원격(Vercel에 연결된) Supabase DB에 마이그레이션을 적용한다.
# DB 비밀번호는 Vercel에서 읽을 수 없는 값이라 직접 입력받고, 어디에도 저장하지 않는다.
# 사용: bash scripts/db-push-remote.sh            (실제 적용)
#       bash scripts/db-push-remote.sh --dry-run  (적용할 목록만 보기)
set -euo pipefail
cd "$(dirname "$0")/.."

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
vercel env pull "$tmp" --environment=production --yes >/dev/null
set -a
. "$tmp"
set +a

read -rsp "Supabase DB 비밀번호: " PW
echo
# 직접 DB 주소는 IPv6 전용이라 세션 풀러(IPv4, 5432)로 접속한다.
URL=$(PW="$PW" node -e 'const e=process.env; console.log(`postgresql://${encodeURIComponent("postgres." + e.SUPABASE_PROJECT_REF)}:${encodeURIComponent(e.PW)}@${e.POSTGRES_POOLER_HOST}:5432/postgres?sslmode=require`)')
npx supabase db push --remote "$URL" "$@"
