import bankJson from '../../data/bank.json';
import v1Json from './bank-v1.json';
import { parse, format } from '@/engine/board';
import { grade, solveLogically } from '@/engine/solver';
import { geometry, parseMini, solvesByFullHouse } from '@/engine/mini';
import type { Bank } from '@/engine/generator';

const bank = bankJson as unknown as Bank;
const v1 = v1Json as unknown as Bank;
const all = () => [...Object.values(bank.levels).flat(), ...bank.stages, ...bank.mini[4], ...bank.mini[6]];
const blanks = (s: string) => [...s].filter((c) => c === '0').length;

test('구성', () => {
  expect(bank.version).toBe(2);
  expect(bank.stages).toHaveLength(100);
  for (const L of [1, 2, 3, 4, 5, 6] as const) expect(bank.levels[L].length).toBeGreaterThanOrEqual(50);
});
test('작은 판 스테이지', () => {
  expect(bank.stages.slice(0, 6).map((p) => [p.size, blanks(p.puzzle)]))
    .toEqual([[4, 2], [4, 4], [4, 6], [6, 6], [6, 9], [6, 12]]);
  for (const p of [...bank.stages.slice(0, 6), ...bank.mini[4], ...bank.mini[6]])
    expect(solvesByFullHouse(parseMini(p.puzzle, p.size!), geometry(p.size!))).toBe(true);
  expect(bank.mini[4].length).toBeGreaterThanOrEqual(20);
  expect(bank.mini[6].length).toBeGreaterThanOrEqual(20);
});
test('작은 판 연습 묶음', () => {
  for (const size of [4, 6] as const)
    bank.mini[size].forEach((p, i) => {
      expect(p).toMatchObject({ id: `M${size}-${i + 1}`, size, level: 1, hardestCount: blanks(p.puzzle) });
      expect(p.clues).toBe(size * size - blanks(p.puzzle));
      expect(p.puzzle).toHaveLength(size * size);
      [...p.puzzle].forEach((c, j) => c !== '0' && expect(c).toBe(p.solution[j]));
    });
});
test('9×9 판정은 지금처럼', () => {
  for (const p of all().filter((p) => !p.size)) {
    expect(grade(parse(p.puzzle))).toEqual({ level: p.level, hardestCount: p.hardestCount });
    expect(format(solveLogically(parse(p.puzzle)).grid)).toBe(p.solution);
  }
});
test('스테이지 구간', () => {
  const band = (n: number) => (n <= 10 ? 1 : n <= 25 ? 2 : n <= 40 ? 3 : n <= 60 ? 4 : n <= 80 ? 5 : 6);
  bank.stages.forEach((p, i) => {
    expect(p.level).toBe(band(i + 1));
    expect(p.id).toBe(`S${i + 1}`);
  });
});
test('퍼즐 중복 없음', () => {
  const ps = all().map((p) => p.puzzle);
  expect(new Set(ps).size).toBe(ps.length);
});
test('스테이지 LV.1–10은 같은 크기 안에서 점점 어려워진다 (빈칸이 계속 늘어남)', () => {
  for (const group of [bank.stages.slice(0, 3), bank.stages.slice(3, 6), bank.stages.slice(6, 10)]) {
    const counts = group.map((p) => blanks(p.puzzle));
    counts.slice(1).forEach((c, i) => expect(c).toBeGreaterThan(counts[i]));
  }
});
test('레벨 2 완만화', () => {
  const c = bank.stages.slice(10, 25).map((p) => p.clues);
  expect(c[0]).toBeGreaterThanOrEqual(40);
  c.slice(1).forEach((x, i) => expect(x).toBeLessThanOrEqual(c[i]));
  expect(bank.levels[2].every((p) => p.clues >= 36 && p.clues <= 50)).toBe(true);
  expect(bank.levels[2]).toHaveLength(50);
  bank.levels[2].forEach((p, i) => expect(p.id).toBe(`L2-${i + 1}`));
});
test('바꾸지 않는 퍼즐은 그대로', () => {
  for (const L of [3, 4, 5, 6] as const) expect(bank.levels[L]).toEqual(v1.levels[L]);
  expect(bank.stages.slice(6, 10)).toEqual(v1.stages.slice(6, 10));
  expect(bank.stages.slice(25)).toEqual(v1.stages.slice(25));
});
