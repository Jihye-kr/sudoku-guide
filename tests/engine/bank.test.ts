import bankJson from '../../data/bank.json';
import { parse, format } from '@/engine/board';
import { grade, solveLogically } from '@/engine/solver';
import type { Bank } from '@/engine/generator';

const bank = bankJson as unknown as Bank;
const all = () => [...Object.values(bank.levels).flat(), ...bank.stages];

test('구성', () => {
  expect(bank.stages).toHaveLength(100);
  for (const L of [1, 2, 3, 4, 5, 6] as const) expect(bank.levels[L].length).toBeGreaterThanOrEqual(50);
});
test('모든 퍼즐의 판정이 레벨과 일치하고 정답과 맞다', () => {
  for (const p of all()) {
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
test('스테이지 LV.1–10은 점점 어려워진다 (풀어야 할 칸 수가 계속 늘어남)', () => {
  const counts = bank.stages.slice(0, 10).map((p) => p.hardestCount);
  counts.slice(1).forEach((c, i) => expect(c).toBeGreaterThan(counts[i]));
});
