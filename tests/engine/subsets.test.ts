import { nakedPair, hiddenPair, nakedTriple, hiddenTriple } from '@/engine/techniques/subsets';
import { emptyWith, mask } from './fixtures';

test('nakedPair: 행 0의 칸 0·1이 {1,2} → 칸 2에서 1,2 제거', () => {
  const { grid, cands } = emptyWith({ 0: [1, 2], 1: [1, 2] });
  const s = nakedPair(grid, cands)!;
  expect(s.cells).toEqual([0, 1]);
  expect(s.eliminations).toEqual(expect.arrayContaining([{ cell: 2, digit: 1 }, { cell: 2, digit: 2 }]));
  expect(s.eliminations!.some((e) => e.cell === 0 || e.cell === 1)).toBe(false);
});
test('hiddenPair: 행 0에서 8,9가 칸 4·5에만 → 그 칸의 다른 후보 제거', () => {
  const over: Record<number, number[]> = {};
  for (let c = 0; c < 9; c++) over[c] = c === 4 || c === 5 ? [1, 2, 3, 8, 9] : [1, 2, 3, 4, 5, 6, 7];
  const { grid, cands } = emptyWith(over);
  const s = hiddenPair(grid, cands)!;
  expect(s.cells).toEqual([4, 5]);
  expect(s.eliminations).toEqual(expect.arrayContaining([{ cell: 4, digit: 1 }, { cell: 5, digit: 3 }]));
  expect(s.eliminations!.some((e) => e.digit === 8 || e.digit === 9)).toBe(false);
});
test('nakedTriple: 칸 0·1·2가 {1,2},{2,3},{1,3} → 칸 3에서 1,2,3 제거', () => {
  const { grid, cands } = emptyWith({ 0: [1, 2], 1: [2, 3], 2: [1, 3] });
  const s = nakedTriple(grid, cands)!;
  expect(s.cells).toEqual([0, 1, 2]);
  expect(s.eliminations).toEqual(expect.arrayContaining([{ cell: 3, digit: 1 }, { cell: 3, digit: 3 }]));
});
test('hiddenTriple: 행 0에서 7,8,9가 칸 3·4·5에만 → 그 칸의 다른 후보 제거', () => {
  const over: Record<number, number[]> = {};
  for (let c = 0; c < 9; c++) over[c] = [3, 4, 5].includes(c) ? [1, 2, 7, 8, 9] : [1, 2, 3, 4, 5, 6];
  const { grid, cands } = emptyWith(over);
  const s = hiddenTriple(grid, cands)!;
  expect(s.cells).toEqual([3, 4, 5]);
  expect(s.eliminations).toEqual(expect.arrayContaining([{ cell: 3, digit: 1 }, { cell: 5, digit: 2 }]));
  expect(s.eliminations!.some((e) => e.digit >= 7)).toBe(false);
});
test('짝은 있지만 지울 후보가 없으면 null', () => {
  const grid = Array(81).fill(9); grid[0] = 0; grid[1] = 0;
  const cands = Array(81).fill(0); cands[0] = mask(1, 2); cands[1] = mask(1, 2);
  expect(nakedPair(grid, cands)).toBeNull();
});
test('짝·숨은 짝 단계는 짝이 되는 숫자를 기록한다', () => {
  const a = emptyWith({ 0: [1, 2], 1: [1, 2] });
  expect(nakedPair(a.grid, a.cands)!.digits).toEqual([1, 2]);
  const over: Record<number, number[]> = {};
  for (let c = 0; c < 9; c++) over[c] = c === 4 || c === 5 ? [1, 2, 3, 8, 9] : [1, 2, 3, 4, 5, 6, 7];
  const b = emptyWith(over);
  expect(hiddenPair(b.grid, b.cands)!.digits).toEqual([8, 9]);
});
