// 문제 은행 생성: npm run bank → data/bank.json
// 시드가 고정이라 다시 실행해도 같은 결과가 나온다. 스테이지가 배포 사이에 바뀌면 진행도가 깨진다.
import { writeFileSync } from 'node:fs';
import { format } from '../src/engine/board';
import { grade } from '../src/engine/solver';
import { generateSolution, makePuzzle, mulberry32, shuffle, type Bank, type Puzzle } from '../src/engine/generator';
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
  // 레벨 1(마지막 남은 칸만)은 빈칸 수가 곧 난이도다. 생성기는 늘 최대(약 21칸)까지 지우므로,
  // 정답 숫자를 다시 채워 빈칸 3, 5, … 21칸으로 곡선을 만든다. 숫자를 더해도 레벨 1로 풀린다.
  if (L === 1) found.slice(0, STAGES[1]).forEach((f, i) => {
    const p = f.puzzle.split('').map(Number);
    const blanks = shuffle(p.flatMap((v, c) => (v ? [] : [c])), rng);
    for (const c of blanks.slice(0, Math.max(0, blanks.length - (3 + 2 * i)))) p[c] = Number(f.solution[c]);
    const g = grade(p)!;
    Object.assign(f, { puzzle: format(p), hardestCount: g.hardestCount, clues: p.filter((v) => v).length });
  });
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
