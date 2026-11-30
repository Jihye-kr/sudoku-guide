import { parse, computeCandidates } from '@/engine/board';
import { fullHouse, hiddenSingle, nakedSingle } from '@/engine/techniques/singles';
import { SOLVED, blank, emptyWith } from './fixtures';

test('fullHouse: 0번 칸만 빈 판 → 행 0에서 5', () => {
  const g = parse(blank(SOLVED, [0]));
  const s = fullHouse(g, computeCandidates(g))!;
  expect(s.placement).toEqual({ cell: 0, digit: 5 });
  expect(s.units[0]).toMatchObject({ kind: 'row', index: 0 });
});
test('fullHouse: 유닛마다 빈칸이 둘 이상이면 null', () => {
  const g = parse(blank(SOLVED, [0, 1, 9, 10]));
  expect(fullHouse(g, computeCandidates(g))).toBeNull();
});
test('hiddenSingle: 행 0에서 1은 칸 3에만', () => {
  const { grid, cands } = emptyWith({ 0: [2, 3], 1: [2, 3], 2: [2, 3], 3: [1, 2], 4: [2, 3], 5: [2, 3], 6: [2, 3], 7: [2, 3], 8: [2, 3] });
  expect(hiddenSingle(grid, cands)!.placement).toEqual({ cell: 3, digit: 1 });
});
test('nakedSingle: 후보가 7 하나인 칸 40', () => {
  const { grid, cands } = emptyWith({ 40: [7] });
  expect(nakedSingle(grid, cands)!.placement).toEqual({ cell: 40, digit: 7 });
});
