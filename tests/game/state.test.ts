import { initGame, reducer, isWrong, canHint, stars, type Action, type GameState } from '@/game/state';
import { rulesFor } from '@/game/rules';
import { SOLVED, blank } from '../engine/fixtures';

const P = blank(SOLVED, [0, 1, 2]); // 정답 5, 3, 4
const start = (limit: number | null = null) => initGame(P, SOLVED, limit);
const play = (s: GameState, ...as: Action[]) => as.reduce(reducer, s);
const solve = [0, 1, 2].flatMap((c, i) => [{ type: 'select', cell: c }, { type: 'input', digit: [5, 3, 4][i] }] as Action[]);

test('주어진 칸은 입력·지우기가 안 된다', () => {
  const s = play(start(), { type: 'select', cell: 3 }, { type: 'input', digit: 1 }, { type: 'erase' });
  expect(s.grid[3]).toBe(6);
  expect(s.history).toHaveLength(0);
});
test('오답은 세고, 되돌려도 줄지 않는다', () => {
  const s = play(start(), { type: 'select', cell: 0 }, { type: 'input', digit: 9 }, { type: 'undo' }, { type: 'input', digit: 8 });
  expect(s.mistakes).toBe(2);
  expect(isWrong(s, 0)).toBe(true);
});
test('되돌리기는 이전 값으로 돌아간다', () => {
  const s = play(start(), { type: 'select', cell: 0 }, { type: 'input', digit: 9 }, { type: 'undo' });
  expect(s.grid[0]).toBe(0);
});
test('정답을 넣으면 피어 메모에서 지워진다', () => {
  const s = play(start(), { type: 'toggleMemo' }, { type: 'select', cell: 1 }, { type: 'input', digit: 5 },
    { type: 'toggleMemo' }, { type: 'select', cell: 0 }, { type: 'input', digit: 5 });
  expect(s.notes[1] & (1 << 5)).toBe(0);
});
test('메모 모드 입력은 메모 비트를 토글한다', () => {
  const s = play(start(), { type: 'toggleMemo' }, { type: 'select', cell: 1 }, { type: 'input', digit: 7 });
  expect(s.notes[1]).toBe(1 << 7);
  expect(s.grid[1]).toBe(0);
  expect(play(s, { type: 'input', digit: 7 }).notes[1]).toBe(0);
});
test('다 풀면 done, 이후 입력·되돌리기·지우기는 무시', () => {
  const s = play(start(), ...solve);
  expect(s.done).toBe(true);
  expect(stars(s)).toBe(3);
  const t = play(s, { type: 'undo' }, { type: 'select', cell: 2 }, { type: 'erase' }, { type: 'input', digit: 1 });
  expect(t.grid).toEqual(s.grid);
});
test('힌트 단계마다 1번, 한도에서 멈춘다', () => {
  const s = play(start(3), { type: 'hint' }, { type: 'hint' }, { type: 'hint' }, { type: 'hint' });
  expect(s.hintStage).toBe(3);
  expect(s.hintsUsed).toBe(3);
  expect(canHint(s)).toBe(false);
  const t = play(start(2), { type: 'hint' }, { type: 'hint' }, { type: 'hint' });
  expect(t.hintsUsed).toBe(2);
  expect(t.hintStage).toBe(2);
});
test('숫자를 넣으면 힌트가 닫힌다', () => {
  const s = play(start(), { type: 'hint' }, { type: 'select', cell: 0 }, { type: 'input', digit: 5 });
  expect(s.hint).toBeNull();
  expect(s.hintStage).toBe(0);
});
test('오답이 있으면 힌트는 error 하나뿐', () => {
  const s = play(start(), { type: 'select', cell: 0 }, { type: 'input', digit: 9 }, { type: 'hint' });
  expect(s.hint).toEqual({ kind: 'error', cells: [0] });
  expect(canHint(s)).toBe(false);
});
test('엔진이 힌트를 못 주면 unavailable', () => {
  // 은행 밖의 판: 해가 여러 개라 기법으로 진행 불가
  const s = play(initGame('0'.repeat(81), SOLVED, null), { type: 'hint' });
  expect(s.hint).toEqual({ kind: 'unavailable' });
  expect(canHint(s)).toBe(false);
});
test('별: 힌트를 썼으면 2, 오답이 있으면 1', () => {
  expect(stars(play(start(), { type: 'hint' }, ...solve))).toBe(2);
  expect(stars(play(start(), { type: 'select', cell: 0 }, { type: 'input', digit: 9 }, ...solve))).toBe(1);
});

const P4 = '0234301221034321', S4 = '1234341221434321';
test('4×4: 입력·오답·완료·별, 메모 비트는 1..4만', () => {
  let s = initGame(P4, S4, 3);
  expect(s.size).toBe(4);
  s = ([{ type: 'select', cell: 0 }, { type: 'input', digit: 2 }] as Action[]).reduce(reducer, s); // 오답
  expect(s.mistakes).toBe(1);
  s = ([{ type: 'erase' }, { type: 'input', digit: 1 }, { type: 'select', cell: 5 }, { type: 'input', digit: 4 },
       { type: 'select', cell: 10 }, { type: 'input', digit: 4 }] as Action[]).reduce(reducer, s);
  expect(s.done).toBe(true); expect(stars(s)).toBe(1);
});
test('4×4 힌트 3단계와 자동 후보', () => {
  let s = initGame(P4, S4, null);
  s = reducer(reducer(reducer(s, { type: 'hint' }), { type: 'hint' }), { type: 'hint' });
  expect(s.hint?.kind).toBe('steps');
  expect(rulesFor(P4).candidates(s.grid).every((m) => (m & ~0b11110) === 0)).toBe(true);
});
test('판 크기를 넘는 숫자는 입력도 메모도 무시한다', () => {
  const s0 = reducer(initGame(P4, S4, null), { type: 'select', cell: 0 });
  const s1 = reducer(s0, { type: 'input', digit: 7 });
  expect(s1).toBe(s0);
  const m0 = reducer(s0, { type: 'toggleMemo' });
  expect(reducer(m0, { type: 'input', digit: 7 })).toBe(m0);
});
