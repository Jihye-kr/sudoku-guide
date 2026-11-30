import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import bankJson from '../../data/bank.json';
import { parse } from '@/engine/board';
import { grade } from '@/engine/solver';
import type { Bank } from '@/engine/generator';

const FILE = 'supabase/migrations/20261130000005_battle_puzzles.sql';
const sql = readFileSync(FILE, 'utf8');
const rows = [...sql.matchAll(/\('(B(\d)-\d+)', (\d), '(\d{81})', '(\d{81})'\)/g)].map((m) => ({ id: m[1], idLevel: +m[2], level: +m[3], puzzle: m[4], solution: m[5] }));

test('레벨마다 30문제, 아이디 유일', () => {
  expect(rows).toHaveLength(180);
  expect(new Set(rows.map((r) => r.id)).size).toBe(180);
  for (const L of [1, 2, 3, 4, 5, 6]) expect(rows.filter((r) => r.level === L && r.idLevel === L)).toHaveLength(30);
});

test('퍼즐은 해답과 맞고, 정확히 그 레벨 기법이 필요하다', () => {
  for (const r of rows) {
    expect([...r.puzzle].every((c, i) => c === '0' || c === r.solution[i])).toBe(true);
    expect(grade(parse(r.puzzle))?.level).toBe(r.level);
  }
});

test('배우기·스테이지 퍼즐과 겹치지 않는다', () => {
  const bank = bankJson as unknown as Bank;
  const known = new Set([...bank.stages, ...Object.values(bank.levels).flat()].map((p) => p.puzzle));
  expect(rows.filter((r) => known.has(r.puzzle))).toEqual([]);
});

test('브라우저 코드는 대결 문제를 참조하지 않는다', () => {
  const hits = execSync(`grep -rlE "battle_puzzles|20261130000005" src || true`, { encoding: 'utf8' }).trim();
  expect(hits).toBe('');
});
