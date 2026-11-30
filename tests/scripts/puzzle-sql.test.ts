import { readFileSync } from 'node:fs';
import bankJson from '../../data/bank.json';
import type { Bank } from '@/engine/generator';
import { puzzleSql } from '../../scripts/build-puzzle-sql';

const bank = bankJson as unknown as Bank;

test('생성한 정답 SQL이 커밋된 파일과 같다', () =>
  expect(puzzleSql(bank)).toBe(readFileSync('supabase/migrations/20261201000002_puzzles_v2.sql', 'utf8')));
test('스테이지 100개, 레벨·작은 판 퍼즐이 크기와 함께 덮어써진다', () => {
  const sql = puzzleSql(bank);
  expect(sql.match(/\('S\d+'/g)).toHaveLength(100);
  expect(sql).toContain(`('S1', 1, 1, 4, '${bank.stages[0].solution}')`);
  expect(sql).toContain(`('S4', 1, 4, 6, '${bank.stages[3].solution}')`);
  expect(sql).toContain(`('S7', 1, 7, 9, '${bank.stages[6].solution}')`);
  expect(sql).toContain(`('L6-1', 6, null, 9, '${bank.levels[6][0].solution}')`);
  expect(sql).toContain(`('M4-1', 1, null, 4, '${bank.mini[4][0].solution}')`);
  expect(sql).toContain(`('M6-20', 1, null, 6, '${bank.mini[6][19].solution}')`);
  expect(sql).toContain('update public.puzzles set stage = null');
  expect(sql).toContain('on conflict (id) do update set level = excluded.level, stage = excluded.stage, size = excluded.size, solution = excluded.solution');
});
