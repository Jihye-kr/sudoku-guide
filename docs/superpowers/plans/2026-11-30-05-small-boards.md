# 입문 구간 작은 판(4×4 · 6×6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 스테이지 LV.1–6과 배우기 레벨 1을 4×4·6×6 작은 판으로 바꾸고, 레벨 2 초반의 난이도 경사를 완만하게 하며, 배우기는 ① 설명과 ② 같이 풀기만 마쳐도 다음 레벨이 열리게 한다.

**Architecture:** 작은 판은 "마지막 남은 칸"만 다루는 별도 엔진 `src/engine/mini.ts`로 만들고, 9×9 엔진(`src/engine/*` 기존 파일)은 바꾸지 않는다. 화면과 게임 진행은 `src/game/rules.ts`가 퍼즐 문자열 길이(16/36/81)로 고른 규칙 묶음을 쓴다. 문제 은행은 기존 결과를 그대로 두고 바꿀 부분만 별도 시드로 덮어쓰며, 서버 정답 표와 검증 함수는 새 마이그레이션으로 갱신한다.

**Tech Stack:** Next.js 15.5 App Router, React 19, Tailwind 4, Vitest, Supabase(Postgres, pgTAP), tsx 스크립트

**Spec:** `docs/superpowers/specs/2026-11-30-small-boards-design.md`
**상위 설계:** `docs/superpowers/specs/2026-11-30-sudoku-guide-design.md` · **디자인:** `docs/design-system.md`
**작업 폴더:** `/Users/jihye/sudoku-guide-small-boards` (브랜치 `feat/small-boards`). 같은 저장소의 `/Users/jihye/sudoku-guide`는 다른 세션이 쓰므로 거기서 브랜치를 바꾸거나 커밋하지 않는다.

## Global Constraints

- 작은 판은 입문 구간에만: 스테이지 LV.1–3 = 4×4(빈칸 2, 4, 6), LV.4–6 = 6×6(빈칸 6, 9, 12), LV.7–10 = 지금 9×9 퍼즐 그대로.
- 배우기 레벨 1: 설명 그림·같이 풀기 = 4×4, 연습 5문제 = 4×4, 4×4, 6×6, 6×6, 9×9 순서.
- 상자: 4×4 → 2×2, 6×6 → 가로 3칸 × 세로 2칸(2행 3열짜리 상자 6개). 칸 번호 = 행 × size + 열, 숫자 1..size, 0 = 빈칸.
- 작은 판 퍼즐은 "마지막 남은 칸"만으로 끝까지 풀려야 한다(그래서 해가 하나).
- 9×9 엔진 동작과 기존 9×9 테스트는 그대로 통과해야 한다. 문제 은행 테스트는 판 크기별로 나눠 고친다(스펙 §6).
- 레벨 2 완만화: 스테이지 LV.11의 주어진 숫자 약 50개(최소 40)에서 LV.25의 약 26개까지 줄인다. 배우기 레벨 2 연습 묶음은 주어진 숫자 36~50개. 모두 레벨 2 판정(숨은 싱글 필요, 그보다 어려운 기법 불필요)이어야 한다.
- 바꾸지 않는 것: 레벨 3–6 퍼즐, 스테이지 S7–S10, S26–S100, 승점 규칙(+3/+10), 기존 계정의 별·클리어 기록.
- 이미 원격에 적용된 마이그레이션 파일은 고치지 않는다. 바뀐 정답은 새 마이그레이션으로 덮어쓴다.
- 힌트 문구 모양은 9×9와 같다. 작은 판 상자 이름: 4×4 "왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래" / 6×6 "왼쪽 위, 오른쪽 위, 왼쪽 가운데, 오른쪽 가운데, 왼쪽 아래, 오른쪽 아래".
- 화면은 `docs/design-system.md`를 따른다(토큰만, 이모지 금지, 44px).
- 배우기 잠금(사용자 요청 2026-11-30): ② 같이 풀기를 마치면 다음 레벨이 열린다. 연습 5문제 통과는 그대로 "통과 ✓"와 첫 통과 +10점의 조건이다. (승점 기준은 설계자 제안 — 사용자 확인 대기)
- 스테이지 안내(사용자 요청 2026-11-30): 스테이지 구간에 해당하는 배우기 레벨이 **열려 있으면**(`isLevelOpen`) 연습을 마치지 않았어도 "안 배운 기법" 배지와 "배우러 가기" 안내 모달을 보이지 않는다. 레벨 1은 늘 열려 있으므로 LV.1–10에는 안내가 없다.

## Review Focus

1. 4×4 판에서 메모·자동 후보·힌트 3단계·오답 표시 → 9×9와 똑같이 동작하고 숫자 5 이상이 어디에도 나오지 않는다 (Task 2 테스트)
2. 길이가 다른 판(예: 4×4 스테이지에 81자, 9×9 스테이지에 16자)을 서버에 보냄 → `bad_input`, 승점 불변 (Task 4 pgTAP)
3. 문제 은행을 다시 생성 → 레벨 3–6, S7–S10, S26–S100이 한 글자도 바뀌지 않는다 (Task 3 테스트)
4. 이미 LV.1–6을 깬 계정 → 별 기록 그대로, 새 작은 판 퍼즐을 다시 깨도 승점 추가 없음 (Task 4 pgTAP)
5. 배우기 레벨 1 연습 5문제를 다 풀고 통과 → `submit_level`이 크기가 섞인 아이디 5개(M4, M4, M6, M6, L1)를 받아 +10 (Task 4 pgTAP)
6. 같이 풀기만 마친 레벨 → 다음 레벨이 열리지만 승점과 "통과 ✓"는 없고, 같이 풀기 기록만으로는 두 단계 뒤 레벨이 열리지 않는다(레벨 1 같이 풀기 → 레벨 2만) (Task 6 테스트, pgTAP)

## File Structure

```
src/engine/mini.ts                 (새) 작은 판 엔진: 기하, 후보, 마지막 남은 칸, 힌트·문구, 생성
src/game/rules.ts                  (새) 크기별 규칙 묶음: rulesFor(puzzle) → 9×9 엔진 또는 mini
src/game/state.ts                  (수정) 규칙 묶음 사용
src/engine/generator.ts            (수정) Puzzle.size?, Bank.mini 타입만 추가
src/game/bank.ts                   (수정) examplePuzzle, practiceSet, puzzleSize
scripts/build-bank.ts              (수정) 기존 생성 뒤 입문·레벨 2 부분만 별도 시드로 덮어쓰기
scripts/build-puzzle-sql.ts        (수정) 새 마이그레이션(upsert) 생성
supabase/migrations/20261201000001_small_boards.sql   검증 함수·정답 표 열
supabase/migrations/20261201000002_puzzles_v2.sql     (생성물) 정답 upsert
src/components/Board.tsx, NumberPad.tsx, Game.tsx     (수정) 크기 대응
src/content/lessons.ts             (수정) guidedSteps 크기 대응, 레벨 1 문구
src/app/learn/[level]/page.tsx, src/app/stages/[n]/page.tsx, src/app/stages/page.tsx  (수정)
docs/design-system.md              (수정) §7 작은 판
tests/engine/mini.test.ts, tests/game/rules.test.ts, tests/engine/bank.test.ts(수정), tests/game/state.test.ts(추가), tests/game/lessons.test.ts(추가), supabase/tests/small_boards.test.sql
```

---

### Task 1: 작은 판 엔진

**Files:**
- Create: `src/engine/mini.ts`, `tests/engine/mini.test.ts`
- Modify: `src/engine/hint.ts` (내부 도우미 `eul`, `list`를 export만 추가 — 동작 변경 없음)

**Interfaces:**
- Consumes: `Unit`, `Grid`, `Step`, `HintResult` 타입, `TECHNIQUE_NAMES`, `mulberry32`/`shuffle`
- Produces:
  ```ts
  export type MiniSize = 4 | 6;
  export type Geometry = { size: MiniSize; boxRows: number; boxCols: number; units: Unit[]; peers: number[][]; boxNames: string[] };
  export function geometry(size: MiniSize): Geometry;                 // 메모이즈
  export function parseMini(s: string, size: MiniSize): Grid;          // 길이 size² 아니면 throw
  export function miniCandidates(g: Grid, geo: Geometry): number[];    // 비트 d = 후보 d (1..size)
  export function miniHint(grid: Grid, solution: Grid, geo: Geometry): HintResult;  // error > solved > 마지막 남은 칸 한 걸음(steps 길이 1). 없으면 throw
  export function miniHintText(r: HintResult, stage: 1 | 2 | 3, geo: Geometry): string;  // hintText와 같은 문구, 상자 이름만 크기별
  export function solvesByFullHouse(puzzle: Grid, geo: Geometry): boolean;
  export function makeMiniPuzzle(size: MiniSize, blanks: number, rng: () => number): { puzzle: string; solution: string };
  ```
  Unit의 `kind`·`index` 규칙은 9×9와 같다. 상자 index는 위에서 아래, 왼쪽에서 오른쪽 순서.

- [ ] **Step 1: 실패하는 테스트** — `tests/engine/mini.test.ts`

```ts
test('기하: 4×4 상자 2×2, 6×6 상자 2행 3열', () => {
  expect(geometry(4).units.filter((u) => u.kind === 'box').map((u) => u.cells)[1]).toEqual([2, 3, 6, 7]);
  expect(geometry(6).units.filter((u) => u.kind === 'box').map((u) => u.cells)[1]).toEqual([3, 4, 5, 9, 10, 11]);
  expect(geometry(4).peers[0].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 8, 12]);
});
test('생성: 빈칸 수, 마지막 남은 칸만으로 풀림, 정답과 일치, 시드 고정', () => {
  for (const [size, blanks] of [[4, 2], [4, 6], [6, 6], [6, 12]] as const) {
    const a = makeMiniPuzzle(size, blanks, mulberry32(7));
    expect([...a.puzzle].filter((c) => c === '0')).toHaveLength(blanks);
    expect(solvesByFullHouse(parseMini(a.puzzle, size), geometry(size))).toBe(true);
    expect(a).toEqual(makeMiniPuzzle(size, blanks, mulberry32(7)));
  }
});
test('힌트 문구: 상자 이름', () => {
  const geo = geometry(4);
  const sol = parseMini('1234341221434321', 4);
  const g = [...sol]; g[0] = 0;  // 왼쪽 위 상자·1행·1열 모두 빈칸 하나
  const r = miniHint(g, sol, geo);
  expect(miniHintText(r, 3, geo)).toContain('1행 1열은 1');
  const g6 = parseMini('123456456123231564564231312645645312', 6); g6[14] = 0;  // 3행 3열
  expect(miniHintText(miniHint(g6, parseMini('123456456123231564564231312645645312', 6), geometry(6)), 1, geometry(6))).toMatch(/왼쪽 가운데 상자|3행|3열/);
});
test('오답이 있으면 error', () => {
  const sol = parseMini('1234341221434321', 4); const g = [...sol]; g[0] = 2;
  expect(miniHint(g, sol, geometry(4))).toEqual({ kind: 'error', cells: [0] });
});
```

- [ ] **Step 2: 실패 확인** — `npm test -- mini` → 모듈 없음으로 FAIL
- [ ] **Step 3: 구현** — 완성판은 작은 판 백트래킹(무작위 숫자 순서), 빈칸은 무작위 순서로 하나씩 뚫되 `solvesByFullHouse`가 거짓이 되면 되돌리고 다음 칸, 목표 개수에 닿으면 끝. 목표에 못 닿으면 새 완성판으로 다시(최대 200번, 그래도 안 되면 throw).
- [ ] **Step 4: 통과 확인** — `npm test` → PASS (기존 9×9 테스트 포함)
- [ ] **Step 5: 커밋** — `feat(engine): 작은 판 엔진`

---

### Task 2: 크기별 규칙 묶음과 게임 진행

**Files:**
- Create: `src/game/rules.ts`, `tests/game/rules.test.ts`
- Modify: `src/game/state.ts`, `tests/game/state.test.ts`

**Interfaces:**
- Consumes: Task 1 전부, 9×9 `parse`, `PEERS`, `computeCandidates`, `getHint`, `hintText`, `UNITS`
- Produces:
  ```ts
  export type Size = 4 | 6 | 9;
  export type Rules = {
    size: Size; cells: number; boxRows: number; boxCols: number;
    peers: number[][]; parse(s: string): Grid; candidates(g: Grid): number[];
    hint(grid: Grid, solution: Grid): HintResult; hintText(r: HintResult, stage: 1 | 2 | 3): string;
  };
  export function sizeOf(puzzle: string | Grid): Size;   // 길이 16→4, 36→6, 81→9, 그 외 throw
  export function rulesFor(puzzle: string | Grid): Rules;  // 크기마다 같은 객체를 돌려준다
  // state.ts: GameState에 size: Size 추가, 나머지 모양·Action·함수 이름은 그대로
  ```

- [ ] **Step 1: 실패하는 테스트**

```ts
// rules.test.ts
test('크기 판단', () => {
  expect(sizeOf('0'.repeat(16))).toBe(4); expect(sizeOf('0'.repeat(36))).toBe(6); expect(sizeOf('0'.repeat(81))).toBe(9);
  expect(() => sizeOf('0'.repeat(20))).toThrow();
  expect(rulesFor('0'.repeat(81)).peers).toBe(PEERS);
});
// state.test.ts (추가) — 4×4 정답 '1234341221434321', 빈칸 0·5·10
const P4 = '0234301221034321', S4 = '1234341221434321';
test('4×4: 입력·오답·완료·별, 메모 비트는 1..4만', () => {
  let s = initGame(P4, S4, 3);
  expect(s.size).toBe(4);
  s = [{ type: 'select', cell: 0 }, { type: 'input', digit: 2 }].reduce(reducer, s);   // 오답
  expect(s.mistakes).toBe(1);
  s = [{ type: 'erase' }, { type: 'input', digit: 1 }, { type: 'select', cell: 5 }, { type: 'input', digit: 4 },
       { type: 'select', cell: 10 }, { type: 'input', digit: 4 }].reduce(reducer, s);
  expect(s.done).toBe(true); expect(stars(s)).toBe(1);
});
test('4×4 힌트 3단계와 자동 후보', () => {
  let s = initGame(P4, S4, null);
  s = reducer(reducer(reducer(s, { type: 'hint' }), { type: 'hint' }), { type: 'hint' });
  expect(s.hint?.kind).toBe('steps');
  expect(rulesFor(P4).candidates(s.grid).every((m) => (m & ~0b11110) === 0)).toBe(true);
});
```

- [ ] **Step 2: 실패 확인** → FAIL · **Step 3: 구현** — state.ts의 `parse`, `PEERS`, `getHint`를 `rulesFor(puzzle)`로 바꾼다. 9×9 경로는 기존 함수를 그대로 감싼다.
- [ ] **Step 4: 통과 확인** — `npm test`, `npx tsc --noEmit` → PASS
- [ ] **Step 5: 커밋** — `feat(game): 판 크기별 규칙`

---

### Task 3: 문제 은행

**Files:**
- Modify: `src/engine/generator.ts`(타입만), `scripts/build-bank.ts`, `data/bank.json`(생성물), `src/game/bank.ts`, `tests/engine/bank.test.ts`, `src/content/lessons.ts`, `tests/game/lessons.test.ts`

**Interfaces:**
- Consumes: Task 1 `makeMiniPuzzle`, `solvesByFullHouse`; Task 2 `rulesFor`, `sizeOf`
- Produces:
  ```ts
  // generator.ts
  export type Puzzle = { id; puzzle; solution; level; hardestCount; clues; size?: 4 | 6 };  // 없으면 9×9
  export type Bank = { version: 2; seed: number; levels: Record<Level, Puzzle[]>; stages: Puzzle[]; mini: { 4: Puzzle[]; 6: Puzzle[] } };
  // bank.ts
  export function examplePuzzle(L: Level): Puzzle;                       // L1 → mini[4][0], 그 외 → levels[L][0]
  export function practiceSet(L: Level, rng: () => number): Puzzle[];   // 5개. L1 → mini4 2, mini6 2, levels[1] 1 (순서 고정, 예제 제외), 그 외 → levels[L].slice(1)에서 무작위 5
  // lessons.ts: guidedSteps / guidedExample 시그니처 그대로, 내부에서 rulesFor(puzzle) 사용
  ```
  아이디: 작은 판 연습 `M4-1…`, `M6-1…`(크기마다 20개 이상, M4-1이 예제). 스테이지 S1–S3 = 4×4(빈칸 2, 4, 6), S4–S6 = 6×6(6, 9, 12). 작은 판의 `level` = 1, `hardestCount` = 빈칸 수, `clues` = 주어진 숫자 수.

규칙: `build-bank.ts`는 지금 생성 과정을 **그대로** 돌린 뒤(같은 시드, 같은 순서), 별도 시드 `20261201`로 다음만 덮어쓴다 — S1–S6, `mini`, S11–S25, `levels[2]`. 레벨 2 퍼즐은 완성판에서 칸을 하나씩 비우며 `grade`가 2를 넘지 않게 유지하는 탐색으로, 레벨 2이면서 목표 주어진 숫자에 맞는 상태를 고른다. S11–S25 목표는 50에서 26까지 고르게(LV.11 ≥ 40), `levels[2]` 50개는 36~50.

- [ ] **Step 1: 실패하는 테스트** — `bank.test.ts`를 크기별로 고친다:

```ts
test('작은 판 스테이지', () => {
  expect(bank.stages.slice(0, 6).map((p) => [p.size, [...p.puzzle].filter((c) => c === '0').length]))
    .toEqual([[4, 2], [4, 4], [4, 6], [6, 6], [6, 9], [6, 12]]);
  for (const p of [...bank.stages.slice(0, 6), ...bank.mini[4], ...bank.mini[6]])
    expect(solvesByFullHouse(parseMini(p.puzzle, p.size!), geometry(p.size!))).toBe(true);
  expect(bank.mini[4].length).toBeGreaterThanOrEqual(20); expect(bank.mini[6].length).toBeGreaterThanOrEqual(20);
});
test('9×9 판정은 지금처럼', () => { /* 기존 판정 테스트를 size 없는 퍼즐에만 적용 */ });
test('레벨 2 완만화', () => {
  const c = bank.stages.slice(10, 25).map((p) => p.clues);
  expect(c[0]).toBeGreaterThanOrEqual(40); c.slice(1).forEach((x, i) => expect(x).toBeLessThanOrEqual(c[i]));
  expect(bank.levels[2].every((p) => p.clues >= 36 && p.clues <= 50)).toBe(true);
});
test('바꾸지 않는 퍼즐은 그대로', () => {
  // v1 = tests/engine/bank-v1.json (커밋 55592f6의 data/bank.json 사본)
  for (const L of [3, 4, 5, 6] as const) expect(bank.levels[L]).toEqual(v1.levels[L]);
  expect(bank.stages.slice(6, 10)).toEqual(v1.stages.slice(6, 10));
  expect(bank.stages.slice(25)).toEqual(v1.stages.slice(25));
});
// lessons.test.ts (추가)
test('레벨 1 예제는 4×4이고 마지막 걸음이 마지막 남은 칸', () => {
  const p = examplePuzzle(1); expect(sizeOf(p.puzzle)).toBe(4);
  expect(guidedSteps(p.puzzle, p.solution, 1).at(-1)!.text).toContain('[마지막 남은 칸]');
});
test('practiceSet(1)은 4,4,6,6,9 순서', () => expect(practiceSet(1, mulberry32(1)).map((p) => sizeOf(p.puzzle))).toEqual([4, 4, 6, 6, 9]));
```
"스테이지 LV.1–10은 점점 어려워진다" 테스트는 같은 크기 안에서 빈칸이 늘어나는지로 바꾼다.

- [ ] **Step 2: 실패 확인** → FAIL · **Step 3: 구현** — 타입, 스크립트, `npm run bank`로 `data/bank.json` 재생성, bank.ts, lessons.ts. `tests/engine/bank-v1.json`은 `git show 55592f6:data/bank.json`으로 만든다.
- [ ] **Step 4: 통과 확인** — `npm test` → PASS
- [ ] **Step 5: 커밋** — `feat(bank): 입문 작은 판과 레벨 2 완만화`

---

### Task 4: 서버 정답 표와 검증 함수

**Files:**
- Create: `supabase/migrations/20261201000001_small_boards.sql`, `supabase/migrations/20261201000002_puzzles_v2.sql`(생성물), `supabase/tests/small_boards.test.sql`
- Modify: `scripts/build-puzzle-sql.ts`, `tests/scripts/puzzle-sql.test.ts`

**Interfaces:**
- Consumes: Task 3 `Bank` v2
- Produces (SQL):
  - `puzzles.solution`을 `text`로 바꾸고 `check (length(solution) in (16, 36, 81) and solution ~ '^[1-9]+$')`, 열 `size smallint not null default 9 check (size in (4, 6, 9))`.
  - `submit_stage`, `submit_level`: 판 길이를 81과 비교하지 않고 그 퍼즐 정답 길이와 같아야 한다(다르면 `bad_input`). 판은 `^[0-9]+$`. 나머지 규칙·오류 코드·반환 jsonb·권한·`search_path = public, pg_temp`는 그대로.
  - `puzzleSql(bank)`는 `insert … on conflict (id) do update set level, stage, size, solution`(stage unique 충돌을 피하려고 먼저 바뀌는 스테이지 번호의 stage를 null로 비운 뒤 넣는다) 형태로 `20261201000002_puzzles_v2.sql`을 만든다. `20261130000002_puzzles.sql`은 고치지 않는다.

- [ ] **Step 1: 실패하는 테스트** — `puzzle-sql.test.ts`를 새 파일과 비교하도록 바꾸고, pgTAP `small_boards.test.sql`:
  - 4×4 스테이지 1 정답으로 `submit_stage(1, 정답16, 3)` → points 3 / 81자 판 → `bad_input` / 9×9 스테이지 7에 16자 → `bad_input` *(Review Focus 2)*
  - 이미 기록이 있는 계정이 새 퍼즐을 다시 깸 → points 그대로, 별은 최고값 *(Review Focus 4)*
  - `submit_level(1, [M4-2, M4-3, M6-1, M6-2, L1-2], 정답들)` → +10 *(Review Focus 5)*
  - 기존 `accounts.test.sql` 전부 통과
- [ ] **Step 2: 실패 확인** — `npm test -- puzzle-sql`, `npm run db:test` → FAIL
- [ ] **Step 3: 구현** — 마이그레이션, `npm run db:puzzles`, `npx supabase db reset`
- [ ] **Step 4: 통과 확인** — `npm test`, `npm run db:test` → PASS
- [ ] **Step 5: 커밋** — `feat(db): 작은 판 정답 검증`

---

### Task 5: 화면

**Files:**
- Modify: `src/components/Board.tsx`, `src/components/NumberPad.tsx`, `src/components/Game.tsx`, `src/app/learn/[level]/page.tsx`, `src/app/stages/[n]/page.tsx`, `src/app/stages/page.tsx`, `src/content/lessons.ts`(레벨 1 문구), `docs/design-system.md`

**Interfaces:**
- Consumes: Task 2 `rulesFor`, `sizeOf`; Task 3 `examplePuzzle`, `practiceSet`, `Puzzle.size`

규칙:
- Board: 열 수·굵은 경계(상자 경계)·피어·aria 라벨을 `rulesFor(grid)`에서. 판 너비는 그대로, 숫자 크기는 칸에 맞춰(4×4는 더 크게). 메모 미니 격자는 4×4 → 2×2, 6×6 → 2행 3열.
- NumberPad: 키는 1..size, 남은 개수 = size − 맞게 놓은 수. 키는 한 줄에 size개, 판 너비에 맞춰 늘어남.
- Game: 자동 후보·힌트 문구를 규칙 묶음으로.
- 배우기: 예제는 `examplePuzzle(L)`, 연습은 `practiceSet(L, rng)`의 순서대로(레벨 1은 4,4,6,6,9). 설명 그림도 `examplePuzzle(L)`에서(레벨 1은 4×4, 후보 표시는 레벨 3 이상만). 레벨 1 첫 문단을 "작은 판부터 시작해요. 4×4 판은 행·열·상자마다 1부터 4까지 한 번씩…"으로 다듬는다(끝 문장에 9×9로 넓혀 간다는 안내).
- 스테이지 플레이 칩: 크기가 9가 아니면 "LV.2 · 마지막 남은 칸 · 4×4". 스테이지 지도 LV.1–10 구간 제목 옆 보조 글: "4×4 → 6×6 → 9×9".
- 디자인 시스템 §7에 작은 판 규칙(경계, 패드 키 수, 칩 표기)을 추가.

- [ ] **Step 1: 확인 기준** — 규칙은 Task 1–4 테스트가 덮는다. 화면은 Step 3에서 브라우저로.
- [ ] **Step 2: 구현**
- [ ] **Step 3: 확인** — `npm run build` 성공. 브라우저(390×844, 360 가로 넘침 확인): 스테이지 LV.1(4×4)을 키보드·패드로 풀기 → 별 → LV.4(6×6) 화면, 패드 키 6개, 경계선 2행 3열 → LV.7은 9×9. 배우기 레벨 1: 설명 그림 4×4 → 같이 풀기 4×4 → 연습 4×4, 4×4, 6×6, 6×6, 9×9 → 통과. 4×4에서 힌트 3단계·메모·자동 후보. 콘솔 오류 없음. 스크린샷 3장.
- [ ] **Step 4: 커밋** — `feat(ui): 작은 판 화면`

---

### Task 6: 같이 풀기로 다음 레벨 열기

**Files:**
- Create: `supabase/migrations/20261201000003_example_clears.sql`, `supabase/tests/example_clears.test.sql`
- Modify: `src/game/progress.ts`, `tests/game/progress.test.ts`, `src/game/account.ts`, `tests/game/account.test.ts`, `src/components/account.tsx`, `src/app/learn/[level]/page.tsx`, `src/app/learn/page.tsx`, `docs/superpowers/specs/2026-11-30-sudoku-guide-design.md`(5.2 문장)

**Interfaces:**
- Consumes: 기존 `Progress`, `isLevelOpen`, `noticeFor`, `fetchAccount`, `useAccount`
- Produces:
  ```ts
  // progress.ts
  export type Progress = { learnCleared: Level[]; examplesDone: Level[]; stageStars: Record<number, 1 | 2 | 3>; noticesSeen: Level[] };
  export const recordExample: (p: Progress, L: Level) => Progress;
  export const isLevelOpen = (p: Progress, L: Level) => L === 1 || p.learnCleared.includes(L - 1) || p.examplesDone.includes(L - 1);
  // noticeFor(p, n): isLevelOpen(p, stageLevel(n))이면 null, 아니면 지금처럼 그 레벨을 안내 대상으로(본 적 있으면 null)
  // 스테이지 지도 "안 배운 기법" 배지: !isLevelOpen(p, L)일 때만
  // loadProgress: examplesDone도 필드별 검증(없으면 [])
  // account.ts
  export async function submitExample(sb, L: Level): Promise<SubmitResult>;   // rpc('mark_example', { p_level })
  // fetchAccount: example_clears도 읽어 examplesDone으로
  // useAccount(): markExample(L): Promise<SubmitResult>   (비로그인: localStorage에 recordExample)
  ```
  SQL: `example_clears(user_id uuid → profiles, level smallint check 1..6, done_at timestamptz default now(), primary key (user_id, level))`, RLS 자기 행 select만, 쓰기 권한 없음. `mark_example(p_level int) returns jsonb` (`security definer`, `search_path = public, pg_temp`, authenticated만): 로그인 확인 → 1..6 → `p_level = 1` 또는 `p_level - 1`이 example_clears나 level_clears에 있어야(`locked`) → `on conflict do nothing` → `{ "points_added": 0, "points": 현재 }`. 승점은 바꾸지 않는다. `submit_level`의 잠금 규칙도 "이전 레벨의 level_clears 또는 example_clears"로 넓힌다.

- [ ] **Step 1: 실패하는 테스트**

```ts
// progress.test.ts
test('같이 풀기로 다음 레벨만 열린다', () => {
  const p = recordExample(EMPTY, 1);
  expect(isLevelOpen(p, 2)).toBe(true); expect(isLevelOpen(p, 3)).toBe(false);
  expect(p.learnCleared).toEqual([]);
  expect(noticeFor(EMPTY, 5)).toBeNull();                       // 레벨 1은 늘 열림 → LV.1–10 안내 없음
  expect(noticeFor(EMPTY, 26)).toBe(3);                        // 레벨 3 잠김 → 안내
  expect(noticeFor(recordExample(EMPTY, 2), 26)).toBeNull();   // 레벨 2 같이 풀기 → 레벨 3 열림 → 안내 없음
  expect(noticeFor(recordExample(EMPTY, 1), 26)).toBe(3);      // 레벨 2만 열림 → LV.26(레벨 3)은 안내
});
test('저장값에 examplesDone이 없거나 깨져도 빈 배열', () =>
  expect(loadProgress({ getItem: () => '{"examplesDone":"x"}' }).examplesDone).toEqual([]));
// account.test.ts
test('submitExample은 mark_example을 부른다', async () => { /* 기록된 rpc 호출 = ('mark_example', { p_level: 2 }) */ });
```
pgTAP `example_clears.test.sql`: `mark_example(1)` → points 그대로, 행 생김 / `mark_example(3)`(2를 안 함) → `locked` / `mark_example(1)` 뒤 `submit_level(2, …정답 5개)` → +10(잠금 통과) / 클라이언트 직접 insert → 42501 / 다른 사용자 행 안 보임.

- [ ] **Step 2: 실패 확인** → FAIL · **Step 3: 구현** — 배우기 레벨 화면은 같이 풀기 완료 모달이 뜰 때 `markExample(L)`을 부르고, 연습 탭은 같이 풀기를 마친 뒤 언제든 이어서 할 수 있다. 스테이지 지도와 스테이지 플레이의 안내는 위 noticeFor/배지 규칙을 따른다. 배우기 지도: 같이 풀기만 마친 레벨은 "연습 남음" 보조 글, 통과는 지금처럼 ✓. 홈 카드의 "레벨 n 배우는 중"은 열린 레벨 중 통과하지 않은 가장 낮은 레벨. 스펙 5.2의 "5개를 다 풀면 다음 레벨이 열린다"를 "같이 풀기를 마치면 다음 레벨이 열리고, 연습 5개를 다 풀면 통과(+10)"로 고친다.
- [ ] **Step 4: 통과 확인** — `npm test`, `npm run db:test`, `npx tsc --noEmit` → PASS. 브라우저: 레벨 1 설명 → 같이 풀기 완료 → 지도에서 레벨 2 열림(레벨 1은 ✓ 없음, "연습 남음") → 새로고침해도 유지(비로그인·로그인 모두).
- [ ] **Step 5: 커밋** — `feat: 같이 풀기를 마치면 다음 레벨 열기`

---

### Task 7: 배포

사용자가 DB 비밀번호를 입력해야 하는 단계가 있다.

- [ ] **Step 1: (사용자) 원격 DB** — 사용자에게 터미널 앱에서 `cd ~/sudoku-guide-small-boards && bash scripts/db-push-remote.sh` 실행을 요청(새 마이그레이션 3개 적용).
- [ ] **Step 2: PR과 머지** — 브랜치를 올리고 PR을 연 뒤 사용자 승인으로 `main`에 머지(Vercel이 `main`을 자동 배포).
- [ ] **Step 3: 프로덕션 확인** — https://sudoku-vs.vercel.app 에서 LV.1(4×4), LV.4(6×6), 배우기 레벨 1 예제를 연다. 로그인 계정으로 LV.1을 깨 승점이 들어가는지(새 계정) 또는 그대로인지(이미 깬 계정) 확인.
