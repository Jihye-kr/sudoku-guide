import { expect, test } from 'vitest';
import {
  appPing, battlePing, battleState, cancelBattle, challenge, claimDisconnect, forfeit, onlineFriends, play, respondBattle, resultView, secondsLeft,
} from '@/game/battle';

type Fake = { data?: unknown; error?: { message: string; code?: string }; throws?: boolean };
const calls: [string, unknown][] = [];
const fakeSb = (f: Fake = {}) =>
  ({
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      if (f.throws) throw new Error('offline');
      return f.error ? { data: null, error: f.error } : { data: f.data ?? null, error: null };
    },
  }) as never;

test('rpc 이름과 인자', async () => {
  calls.length = 0;
  await appPing(fakeSb());
  await onlineFriends(fakeSb({ data: [] }));
  await challenge(fakeSb({ data: 'id' }), 'f', 3);
  await cancelBattle(fakeSb(), 'b');
  await respondBattle(fakeSb({ data: 'active' }), 'b', true);
  await battlePing(fakeSb(), 'b');
  await play(fakeSb({ data: { result: 'over' } }), 'b', 10, 7);
  await forfeit(fakeSb({ data: { result: 'over' } }), 'b');
  await claimDisconnect(fakeSb({ data: { result: 'won' } }), 'b');
  expect(calls).toEqual([
    ['app_ping', undefined],
    ['online_friends', undefined],
    ['challenge', { p_friend: 'f', p_level: 3 }],
    ['cancel_battle', { p_id: 'b' }],
    ['respond_battle', { p_id: 'b', p_accept: true }],
    ['battle_ping', { p_id: 'b' }],
    ['play', { p_id: 'b', p_cell: 10, p_digit: 7 }],
    ['forfeit', { p_id: 'b' }],
    ['claim_disconnect', { p_id: 'b' }],
  ]);
});

test('응답을 camelCase로', async () => {
  const raw = {
    id: 'b', status: 'active', level: 2, puzzle: '0'.repeat(81), blanks: 40, starts_at: 's', ended_at: null, winner: null, end_reason: null, now: 'n',
    me: { board: '1'.repeat(81), lock_until: 'l', filled: 3 }, opp: { id: 'o', nickname: '비비', filled: 5, seen_at: 'x' },
  };
  expect(await battleState(fakeSb({ data: raw }), 'b')).toEqual({ ok: true, data: {
    id: 'b', status: 'active', level: 2, puzzle: '0'.repeat(81), blanks: 40, startsAt: 's', endedAt: null, winner: null, endReason: null, now: 'n',
    me: { board: '1'.repeat(81), lockUntil: 'l', filled: 3 }, opp: { id: 'o', nickname: '비비', filled: 5, seenAt: 'x' },
  } });
  expect(await play(fakeSb({ data: { result: 'wrong', lock_until: 'l' } }), 'b', 0, 1)).toEqual({ ok: true, data: { result: 'wrong', lockUntil: 'l' } });
  expect(await play(fakeSb({ data: { result: 'correct', filled: 2, status: 'active', winner: null } }), 'b', 0, 1))
    .toEqual({ ok: true, data: { result: 'correct', filled: 2, status: 'active', winner: null } });
});

test('오류', async () => {
  expect(await challenge(fakeSb({ error: { message: 'busy' } }), 'f', 1)).toEqual({ ok: false, error: 'busy' });
  expect(await claimDisconnect(fakeSb({ error: { message: 'not_yet' } }), 'b')).toEqual({ ok: false, error: 'not_yet' });
  expect(await play(fakeSb({ error: { message: 'x', code: 'PGRST301' } }), 'b', 0, 1)).toEqual({ ok: false, error: 'not_signed_in' });
  expect(await play(fakeSb({ throws: true }), 'b', 0, 1)).toEqual({ ok: false, error: 'network' });
  expect(await challenge(fakeSb({ error: { message: 'already_friends' } }), 'f', 1)).toEqual({ ok: false, error: 'network' });
});

test('남은 초: 서버 시계 보정, 올림, 0 이상', () => {
  const fetched = Date.parse('2026-01-01T00:00:00Z');
  // 서버 시계가 5초 빠르다: 서버 기준 10초 뒤 = 이 기기 기준 5초 뒤가 아니라 10초 뒤
  expect(secondsLeft('2026-01-01T00:00:15Z', '2026-01-01T00:00:05Z', fetched, fetched)).toBe(10);
  expect(secondsLeft('2026-01-01T00:00:15Z', '2026-01-01T00:00:05Z', fetched, fetched + 2500)).toBe(8);
  expect(secondsLeft('2026-01-01T00:00:01Z', '2026-01-01T00:00:05Z', fetched, fetched)).toBe(0);
});

test('결과 화면', () => {
  const v = (winner: string | null, endReason: string, status = 'finished') => resultView({ status, winner, endReason } as never, 'me');
  expect(v('me', 'solved')).toEqual({ title: '이겼어요', reason: '먼저 다 풀었어요', points: 30 });
  expect(v('o', 'solved')).toEqual({ title: '졌어요', reason: '상대가 먼저 풀었어요', points: 5 });
  expect(v('me', 'forfeit')).toEqual({ title: '이겼어요', reason: '상대가 포기했어요', points: 30 });
  expect(v('o', 'forfeit')).toEqual({ title: '졌어요', reason: '포기했어요', points: 0 });
  expect(v('me', 'disconnect')).toEqual({ title: '이겼어요', reason: '상대 연결이 끊겼어요', points: 30 });
  expect(v('o', 'disconnect')).toEqual({ title: '졌어요', reason: '연결이 끊겨 졌어요', points: 0 });
  expect(v(null, 'timeout', 'void')).toEqual({ title: '무효예요', reason: '30분이 지나 무효예요', points: 0 });
  expect(v(null, 'both_left', 'void')).toEqual({ title: '무효예요', reason: '둘 다 나가서 무효예요', points: 0 });
  expect(v(null, 'no_show', 'void')).toEqual({ title: '무효예요', reason: '상대가 들어오지 않아 무효예요', points: 0 });
});

test('반복 신청은 too_soon', async () => {
  const { BATTLE_ERROR_TEXT } = await import('@/game/battle');
  expect(await challenge(fakeSb({ error: { message: 'too_soon' } }), 'f', 1)).toEqual({ ok: false, error: 'too_soon' });
  expect(BATTLE_ERROR_TEXT.too_soon).toBe('잠시 뒤에 다시 신청해 주세요');
});

test('시작하지 않은 대결 문구', async () => {
  const { closedText } = await import('@/game/battle');
  expect(closedText('declined')).toBe('상대가 신청을 거절했어요');
  expect(closedText('cancelled')).toBe('취소된 신청이에요');
  expect(closedText('expired')).toBe('시간이 지나 사라진 신청이에요');
});
