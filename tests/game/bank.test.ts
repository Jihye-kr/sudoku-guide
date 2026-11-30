import { stageLevel, stagePuzzle, levelPuzzles } from '@/game/bank';

test('stageLevel 구간', () =>
  expect([1, 10, 11, 25, 26, 40, 41, 60, 61, 80, 81, 100].map(stageLevel)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]));
test('stagePuzzle은 1부터', () => {
  expect(stagePuzzle(1).id).toBe('S1');
  expect(() => stagePuzzle(0)).toThrow();
  expect(() => stagePuzzle(101)).toThrow();
});
test('levelPuzzles', () => expect(levelPuzzles(3).every((p) => p.level === 3)).toBe(true));
