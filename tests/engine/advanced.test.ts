import { xWing, xyWing } from '@/engine/techniques/advanced';
import { emptyWith } from './fixtures';

test('xWing: 4가 행 1·5에서 열 2·6에만 → 열 2의 다른 칸에서 4 제거', () => {
  const no4 = [1, 2, 3, 5, 6, 7, 8, 9];
  const over: Record<number, number[]> = {};
  for (const r of [1, 5]) for (let c = 0; c < 9; c++) if (c !== 2 && c !== 6) over[r * 9 + c] = no4;
  const { grid, cands } = emptyWith(over);
  const s = xWing(grid, cands)!;
  expect([...s.cells].sort((a, b) => a - b)).toEqual([11, 15, 47, 51]);
  expect(s.eliminations).toContainEqual({ cell: 2, digit: 4 });
  expect(s.eliminations).toContainEqual({ cell: 78, digit: 4 });
  expect(s.eliminations!.some((e) => [11, 15, 47, 51].includes(e.cell))).toBe(false);
  expect(s.eliminations!.every((e) => e.digit === 4 && (e.cell % 9 === 2 || e.cell % 9 === 6))).toBe(true);
});
test('xyWing: 중심 0{1,2}, 날개 4{1,3}, 날개 18{2,3} → 칸 22에서 3 제거', () => {
  const { grid, cands } = emptyWith({ 0: [1, 2], 4: [1, 3], 18: [2, 3] });
  const s = xyWing(grid, cands)!;
  expect(s.cells).toEqual([0, 4, 18]);
  expect(s.eliminations).toContainEqual({ cell: 22, digit: 3 });
  expect(s.eliminations!.every((e) => e.digit === 3)).toBe(true);
});
