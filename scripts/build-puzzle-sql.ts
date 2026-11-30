// 정답 테이블 생성: npm run db:puzzles → supabase/migrations/20261130000002_puzzles.sql
// 문제 은행이 바뀌면 다시 실행한다. 테스트가 커밋된 파일과 생성 결과를 비교한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Bank, Puzzle } from '../src/engine/generator';

const OUT = 'supabase/migrations/20261130000002_puzzles.sql';

export function puzzleSql(bank: Bank): string {
  const row = (p: Puzzle, stage: number | null) => `('${p.id}', ${p.level}, ${stage ?? 'null'}, '${p.solution}')`;
  const rows = [
    ...bank.stages.map((p, i) => row(p, i + 1)),
    ...Object.values(bank.levels).flat().map((p) => row(p, null)),
  ];
  return `-- npm run db:puzzles 로 생성. 직접 고치지 않는다.\ninsert into public.puzzles (id, level, stage, solution) values\n${rows.join(',\n')};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bank = JSON.parse(readFileSync('data/bank.json', 'utf8')) as Bank;
  writeFileSync(OUT, puzzleSql(bank));
}
