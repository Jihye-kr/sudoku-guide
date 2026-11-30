// 대결 문제 생성: npm run db:battle → supabase/migrations/20261130000005_battle_puzzles.sql
// 정답이 브라우저로 가면 안 되므로 JSON으로 저장하지 않고 마이그레이션 SQL로만 남긴다. 시드가 고정이라 다시 실행해도 같다.
import { readFileSync, writeFileSync } from 'node:fs';
import { format } from '../src/engine/board';
import { generateSolution, makePuzzle, mulberry32, type Bank } from '../src/engine/generator';
import { grade } from '../src/engine/solver';
import type { Level } from '../src/engine/types';

const OUT = 'supabase/migrations/20261130000005_battle_puzzles.sql';
const SEED = 20261201;
const PER_LEVEL = 30;

const bank = JSON.parse(readFileSync('data/bank.json', 'utf8')) as Bank;
const seen = new Set([...bank.stages, ...Object.values(bank.levels).flat()].map((p) => p.puzzle));
const rng = mulberry32(SEED);
const rows: string[] = [];

for (const L of [1, 2, 3, 4, 5, 6] as Level[]) {
  let n = 0;
  const t0 = Date.now();
  while (n < PER_LEVEL) {
    const solution = generateSolution(rng);
    const p = makePuzzle(solution, L, rng);
    const puzzle = format(p);
    if (seen.has(puzzle) || grade(p)?.level !== L) continue;
    seen.add(puzzle);
    rows.push(`('B${L}-${++n}', ${L}, '${puzzle}', '${format(solution)}')`);
  }
  console.log(`레벨 ${L}: ${PER_LEVEL}개 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}

writeFileSync(OUT, `-- npm run db:battle 로 생성. 직접 고치지 않는다. 클라이언트는 이 표를 읽지 못한다.
create table public.battle_puzzles (
  id text primary key,
  level smallint not null check (level between 1 and 6),
  puzzle char(81) not null,
  solution char(81) not null
);
alter table public.battle_puzzles enable row level security;
revoke all on public.battle_puzzles from anon, authenticated;

insert into public.battle_puzzles (id, level, puzzle, solution) values
${rows.join(',\n')};
`);
