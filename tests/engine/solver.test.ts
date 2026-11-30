import { parse, format } from '@/engine/board';
import { grade, solveLogically, nextStep, TECHNIQUES } from '@/engine/solver';
import { SOLVED, blank, emptyWith } from './fixtures';

test('빈칸 하나 → level 1, 1단계', () => expect(grade(parse(blank(SOLVED, [0])))).toEqual({ level: 1, hardestCount: 1 }));
test('쉬운 기법을 먼저 쓴다: 빈칸 두 개 퍼즐은 level 1', () => expect(grade(parse(blank(SOLVED, [0, 80])))!.level).toBe(1));
test('solveLogically는 정답에 도달한다', () => {
  const r = solveLogically(parse(blank(SOLVED, [0, 10, 20, 30, 40, 50, 60, 70, 80])));
  expect(r.solved).toBe(true);
  expect(format(r.grid)).toBe(SOLVED);
});
test('해가 여러 개인 빈 판은 null', () => expect(grade(Array(81).fill(0))).toBeNull());
test('TECHNIQUES는 레벨 순서', () => {
  const levels = TECHNIQUES.map((t) => t.level);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(TECHNIQUES).toHaveLength(11);
});
test('nextStep은 가장 쉬운 기법을 고른다', () => {
  const { grid, cands } = emptyWith({ 40: [7], 0: [1, 2], 1: [1, 2] });
  expect(nextStep(grid, cands)!.technique).toBe('naked-single');
});
