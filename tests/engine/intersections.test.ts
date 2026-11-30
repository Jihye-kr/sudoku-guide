import { pointing, boxLine } from '@/engine/techniques/intersections';
import { emptyWith } from './fixtures';

const no5 = [1, 2, 3, 4, 6, 7, 8, 9];

test('pointing: 상자 0에서 5가 행 0(칸 0·1)에만 → 칸 3에서 5 제거', () => {
  const { grid, cands } = emptyWith({ 2: no5, 9: no5, 10: no5, 11: no5, 18: no5, 19: no5, 20: no5 });
  const s = pointing(grid, cands)!;
  expect(s.units.map((u) => u.kind)).toEqual(['box', 'row']);
  expect(s.cells).toEqual([0, 1]);
  expect(s.eliminations).toContainEqual({ cell: 3, digit: 5 });
  expect(s.eliminations!.every((e) => e.digit === 5 && e.cell > 2 && e.cell < 9)).toBe(true);
});
test('boxLine: 행 0에서 5가 상자 0에만 → 칸 9에서 5 제거', () => {
  const { grid, cands } = emptyWith({ 3: no5, 4: no5, 5: no5, 6: no5, 7: no5, 8: no5 });
  const s = boxLine(grid, cands)!;
  expect(s.units.map((u) => u.kind)).toEqual(['row', 'box']);
  expect(s.eliminations).toContainEqual({ cell: 9, digit: 5 });
  expect(s.eliminations!.every((e) => e.digit === 5 && e.cell >= 9)).toBe(true);
});
