# sudoku vs

스도쿠를 푸는 방법을 알려주는 길잡이. 배우기(기법 6단계) · 스테이지(LV.1~100) · 계정과 승점.

- 사이트: https://sudoku-vs.vercel.app
- 설계: `docs/superpowers/specs/2026-11-30-sudoku-guide-design.md` · 디자인 시스템: `docs/design-system.md`

## 로컬 실행

Node 22 이상과 Docker가 필요하다.

```bash
npm install
npm run db:start          # 로컬 Supabase (처음엔 이미지 내려받기로 오래 걸림)
npx supabase status       # API URL과 anon key 확인
```

`.env.local`에 로컬 값을 넣는다(커밋하지 않음).

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase status의 anon key>
```

```bash
npm run dev               # http://127.0.0.1:3000 (메일 링크가 이 주소를 쓴다)
```

로컬 메일함: http://localhost:54324

## 테스트

```bash
npm test                  # Vitest
npm run db:test           # pgTAP (로컬 Supabase가 켜져 있어야 함)
npx tsc --noEmit && npm run lint
```

## DB 변경

1. `supabase/migrations/`에 새 파일을 추가한다(이미 적용된 파일은 고치지 않는다).
2. 로컬: `npx supabase db reset` → `npm run db:test`
3. 원격: `bash scripts/db-push-remote.sh` (Supabase DB 비밀번호를 물어본다. 저장하지 않음)

정답 퍼즐 마이그레이션은 `npm run db:puzzles`가 `data/bank.json`에서 만든다.

## 배포

Vercel 프로젝트 `sudoku-guide`(GitHub 연결)에 Supabase가 Vercel Marketplace로 붙어 있고, 환경 변수는 통합이 넣는다.

- 프로덕션 배포: `vercel deploy --prod` 또는 `main`에 머지
- Supabase Auth 설정: Site URL `https://sudoku-vs.vercel.app`, Redirect URLs에 `https://sudoku-vs.vercel.app/**`, `https://sudoku-guide.vercel.app/**`, 로컬 `/auth/confirm` 주소
- 메일은 Supabase 기본 발송이다(시간당 몇 통, 팀 멤버 주소로만). 친구들에게 열려면 도메인을 정하고 Resend를 SMTP로 연결한다. 기본 발송에서는 메일 템플릿을 바꿀 수 없어 `/auth/confirm`이 기본 링크(`?code=`)와 우리 템플릿 링크(`?token_hash=`)를 모두 처리한다.
