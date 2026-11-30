import { parse, format, UNITS, PEERS, computeCandidates, applyStep, bits } from '@/engine/board';
import { SOLVED, blank, emptyWith } from './fixtures';

test('parse/format 왕복', () => expect(format(parse(SOLVED))).toBe(SOLVED));
test('잘못된 입력은 throw', () => {
  expect(() => parse('123')).toThrow();
  expect(() => parse('x'.repeat(81))).toThrow();
});
test('UNITS 27개, PEERS 20개', () => {
  expect(UNITS).toHaveLength(27);
  expect(PEERS[40]).toHaveLength(20);
  expect(UNITS[18].cells).toEqual([0, 1, 2, 9, 10, 11, 18, 19, 20]);
});
test('빈칸 하나의 후보는 정답 하나', () => {
  const c = computeCandidates(parse(blank(SOLVED, [0])));
  expect(bits(c[0])).toEqual([5]);
  expect(c[1]).toBe(0);
});
test('applyStep 확정은 피어 후보에서만 제거하고 원본은 그대로', () => {
  const { grid, cands } = emptyWith({});
  const r = applyStep(grid, cands, { technique: 'naked-single', units: [], cells: [0], placement: { cell: 0, digit: 5 } });
  expect(r.grid[0]).toBe(5);
  expect(r.cands[0]).toBe(0);
  expect(bits(r.cands[1])).not.toContain(5);
  expect(bits(r.cands[80])).toContain(5);
  expect(grid[0]).toBe(0);
});
test('applyStep 제거', () => {
  const { grid, cands } = emptyWith({});
  const r = applyStep(grid, cands, { technique: 'x-wing', units: [], cells: [], eliminations: [{ cell: 3, digit: 4 }] });
  expect(bits(r.cands[3])).toEqual([1, 2, 3, 5, 6, 7, 8, 9]);
});
