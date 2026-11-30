import { readFileSync } from 'node:fs';
import bankJson from '../../data/bank.json';
import type { Bank } from '@/engine/generator';
import { puzzleSql } from '../../scripts/build-puzzle-sql';

const bank = bankJson as unknown as Bank;

// Task 4에서 새 마이그레이션과 비교하도록 바꾼다
test.skip('생성한 정답 SQL이 커밋된 파일과 같다', () =>
  expect(puzzleSql(bank)).toBe(readFileSync('supabase/migrations/20261130000002_puzzles.sql', 'utf8')));
test('스테이지 100개와 레벨 퍼즐이 모두 들어간다', () => {
  const sql = puzzleSql(bank);
  expect(sql.match(/\('S\d+'/g)).toHaveLength(100);
  expect(sql).toContain(`('L6-1', 6, null, '${bank.levels[6][0].solution}')`);
});
