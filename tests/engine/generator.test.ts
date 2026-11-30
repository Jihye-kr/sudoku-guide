import { UNITS } from '@/engine/board';
import { grade, solveLogically } from '@/engine/solver';
import { generateSolution, makePuzzle, mulberry32 } from '@/engine/generator';

test('같은 시드 → 같은 퍼즐', () => {
  const a = makePuzzle(generateSolution(mulberry32(1)), 2, mulberry32(2));
  const b = makePuzzle(generateSolution(mulberry32(1)), 2, mulberry32(2));
  expect(a).toEqual(b);
});
test('완성판은 유효하다', () => {
  const s = generateSolution(mulberry32(7));
  for (const u of UNITS) expect(new Set(u.cells.map((c) => s[c])).size).toBe(9);
});
test('makePuzzle 결과는 maxLevel 이하로 풀리고 정답과 맞다', () => {
  const sol = generateSolution(mulberry32(3));
  const p = makePuzzle(sol, 3, mulberry32(4));
  expect(grade(p)!.level).toBeLessThanOrEqual(3);
  expect(solveLogically(p).grid).toEqual(sol);
  expect(p.filter((v) => v).length).toBeLessThan(81);
});
