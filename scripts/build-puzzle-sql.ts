// 정답 테이블 생성: npm run db:puzzles → supabase/migrations/20261201000002_puzzles_v2.sql
// 이미 적용된 20261130000002_puzzles.sql은 그대로 두고, 은행 전체를 덮어쓴다(upsert).
// 문제 은행이 바뀌면 다시 실행한다. 테스트가 커밋된 파일과 생성 결과를 비교한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Bank, Puzzle } from '../src/engine/generator';

const OUT = 'supabase/migrations/20261201000002_puzzles_v2.sql';

export function puzzleSql(bank: Bank): string {
  const row = (p: Puzzle, stage: number | null) =>
    `('${p.id}', ${p.level}, ${stage ?? 'null'}, ${p.size ?? 9}, '${p.solution}')`;
  const rows = [
    ...bank.stages.map((p, i) => row(p, i + 1)),
    ...Object.values(bank.levels).flat().map((p) => row(p, null)),
    ...Object.values(bank.mini).flat().map((p) => row(p, null)),
  ];
  return `-- npm run db:puzzles 로 생성. 직접 고치지 않는다.
-- stage는 unique라 번호가 옮겨 가도 부딪히지 않게 먼저 비우고 다시 채운다.
update public.puzzles set stage = null where stage is not null;
insert into public.puzzles (id, level, stage, size, solution) values
${rows.join(',\n')}
on conflict (id) do update set level = excluded.level, stage = excluded.stage, size = excluded.size, solution = excluded.solution;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bank = JSON.parse(readFileSync('data/bank.json', 'utf8')) as Bank;
  writeFileSync(OUT, puzzleSql(bank));
}
