// 문제 은행 생성: npm run bank → data/bank.json
// 시드가 고정이라 다시 실행해도 같은 결과가 나온다. 스테이지가 배포 사이에 바뀌면 진행도가 깨진다.
import { writeFileSync } from 'node:fs';
import { format } from '../src/engine/board';
import { grade } from '../src/engine/solver';
import { generateSolution, makePuzzle, mulberry32, type Bank, type Puzzle } from '../src/engine/generator';
import type { Level } from '../src/engine/types';

const SEED = 20261130;
const PRACTICE = 50;
const STAGES: Record<Level, number> = { 1: 10, 2: 15, 3: 15, 4: 20, 5: 20, 6: 20 };

const rng = mulberry32(SEED);
const seen = new Set<string>();
const bank: Bank = { version: 1, seed: SEED, levels: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, stages: [] };

for (const L of [1, 2, 3, 4, 5, 6] as Level[]) {
  const need = PRACTICE + STAGES[L];
  const found: Omit<Puzzle, 'id'>[] = [];
  let tries = 0;
  const t0 = Date.now();
  while (found.length < need) {
    tries++;
    const solution = generateSolution(rng);
    const p = makePuzzle(solution, L, rng);
    const g = grade(p)!;
    const puzzle = format(p);
    if (g.level !== L || seen.has(puzzle)) continue;
    seen.add(puzzle);
    found.push({ puzzle, solution: format(solution), level: L, hardestCount: g.hardestCount, clues: p.filter((v) => v).length });
  }
  const stages = found
    .slice(0, STAGES[L])
    .sort((a, b) => a.hardestCount - b.hardestCount || b.clues - a.clues);
  bank.stages.push(...stages.map((p) => ({ id: '', ...p })));
  bank.levels[L] = found.slice(STAGES[L]).map((p, i) => ({ id: `L${L}-${i + 1}`, ...p }));
  console.log(`레벨 ${L}: ${need}개 (시도 ${tries}회, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}
bank.stages.forEach((p, i) => (p.id = `S${i + 1}`));

writeFileSync('data/bank.json', JSON.stringify(bank, null, 1) + '\n');
console.log(`완료: 스테이지 ${bank.stages.length}개`);
