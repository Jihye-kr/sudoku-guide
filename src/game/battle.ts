import type { SupabaseClient } from '@supabase/supabase-js';
import { call, type Result } from './rpc';

export type BattleStatus = 'invited' | 'active' | 'finished' | 'void' | 'declined' | 'cancelled' | 'expired';
export type EndReason = 'solved' | 'forfeit' | 'disconnect' | 'timeout' | 'both_left' | 'no_show';
// battles 표 한 행(Realtime으로 오는 모양 그대로)
export type BattleRow = {
  id: string; challenger: string; opponent: string; level: number; status: BattleStatus; created_at: string;
  starts_at: string | null; winner: string | null; end_reason: EndReason | null; challenger_filled: number; opponent_filled: number; blanks: number;
};
export type BattleState = {
  id: string; status: BattleStatus; level: number; puzzle: string | null; blanks: number; // puzzle: 수락 전엔 null
  startsAt: string | null; endedAt: string | null; winner: string | null; endReason: EndReason | null; now: string;
  me: { board: string; lockUntil: string | null; filled: number };
  opp: { id: string; nickname: string; filled: number; seenAt: string | null };
};
export type PlayResult =
  | { result: 'correct'; filled: number; status: BattleStatus; winner: string | null }
  | { result: 'wrong' | 'locked'; lockUntil: string }
  | { result: 'not_started' | 'over' };

const KNOWN = ['not_found', 'not_friends', 'busy', 'too_soon', 'bad_input', 'not_yet'] as const;
export type BattleError = (typeof KNOWN)[number] | 'not_signed_in' | 'network';
type R<T> = Promise<Result<T, (typeof KNOWN)[number]>>;

export const BATTLE_ERROR_TEXT: Record<BattleError, string> = {
  not_signed_in: '다시 로그인해 주세요',
  not_found: '이미 끝났거나 없는 대결이에요',
  not_friends: '친구에게만 신청할 수 있어요',
  busy: '나나 친구가 이미 다른 대결 중이에요',
  too_soon: '잠시 뒤에 다시 신청해 주세요',
  bad_input: '그 칸에는 둘 수 없어요',
  not_yet: '상대 연결을 다시 확인하고 있어요',
  network: '연결이 불안정해요. 다시 시도해 주세요',
};

const rpc = <T>(sb: SupabaseClient, fn: string, args?: object): R<T> => call<T, (typeof KNOWN)[number]>(sb, fn, KNOWN, args);
async function mapped<A, T>(p: R<A>, f: (a: A) => T): R<T> {
  const r = await p;
  return r.ok ? { ok: true, data: f(r.data) } : r;
}

export const appPing = (sb: SupabaseClient) => rpc<null>(sb, 'app_ping');
export const onlineFriends = (sb: SupabaseClient) => rpc<{ id: string; online: boolean }[]>(sb, 'online_friends');
export const challenge = (sb: SupabaseClient, friendId: string, level: number) => rpc<string>(sb, 'challenge', { p_friend: friendId, p_level: level });
export const cancelBattle = (sb: SupabaseClient, id: string) => rpc<null>(sb, 'cancel_battle', { p_id: id });
export const respondBattle = (sb: SupabaseClient, id: string, accept: boolean) =>
  rpc<'active' | 'declined' | 'expired'>(sb, 'respond_battle', { p_id: id, p_accept: accept });
export const battlePing = (sb: SupabaseClient, id: string) => rpc<null>(sb, 'battle_ping', { p_id: id });
export const forfeit = (sb: SupabaseClient, id: string) => rpc<{ result: 'forfeit' | 'over' }>(sb, 'forfeit', { p_id: id });
export const claimDisconnect = (sb: SupabaseClient, id: string) => rpc<{ result: 'won' | 'over' }>(sb, 'claim_disconnect', { p_id: id });

type RawState = {
  id: string; status: BattleStatus; level: number; puzzle: string | null; blanks: number; starts_at: string | null; ended_at: string | null;
  winner: string | null; end_reason: EndReason | null; now: string;
  me: { board: string; lock_until: string | null; filled: number }; opp: { id: string; nickname: string; filled: number; seen_at: string | null };
};
export const battleState = (sb: SupabaseClient, id: string) =>
  mapped(rpc<RawState>(sb, 'battle_state', { p_id: id }), (s): BattleState => ({
    id: s.id, status: s.status, level: s.level, puzzle: s.puzzle, blanks: s.blanks, startsAt: s.starts_at, endedAt: s.ended_at,
    winner: s.winner, endReason: s.end_reason, now: s.now,
    me: { board: s.me.board, lockUntil: s.me.lock_until, filled: s.me.filled },
    opp: { id: s.opp.id, nickname: s.opp.nickname, filled: s.opp.filled, seenAt: s.opp.seen_at },
  }));

type RawPlay = { result: PlayResult['result']; lock_until?: string; filled?: number; status?: BattleStatus; winner?: string | null };
export const play = (sb: SupabaseClient, id: string, cell: number, digit: number) =>
  mapped(rpc<RawPlay>(sb, 'play', { p_id: id, p_cell: cell, p_digit: digit }), (p): PlayResult =>
    p.result === 'correct' ? { result: 'correct', filled: p.filled!, status: p.status!, winner: p.winner ?? null }
      : p.result === 'wrong' || p.result === 'locked' ? { result: p.result, lockUntil: p.lock_until! }
        : { result: p.result });

// 서버 시각 기준 until까지 남은 초(올림). serverNow는 fetchedAtMs(이 기기 시각)에 받은 서버 시각.
export function secondsLeft(untilIso: string, serverNowIso: string, fetchedAtMs: number, nowMs: number): number {
  const serverNowMs = Date.parse(serverNowIso) + (nowMs - fetchedAtMs);
  return Math.max(0, Math.ceil((Date.parse(untilIso) - serverNowMs) / 1000));
}

// 수락되지 않고 끝난 신청
export const closedText = (status: 'declined' | 'cancelled' | 'expired') =>
  ({ declined: '상대가 신청을 거절했어요', cancelled: '취소된 신청이에요', expired: '시간이 지나 사라진 신청이에요' })[status];

const REASON: Record<EndReason, [win: string, lose: string]> = {
  solved: ['먼저 다 풀었어요', '상대가 먼저 풀었어요'],
  forfeit: ['상대가 포기했어요', '포기했어요'],
  disconnect: ['상대 연결이 끊겼어요', '연결이 끊겨 졌어요'],
  timeout: ['30분이 지나 무효예요', '30분이 지나 무효예요'],
  both_left: ['둘 다 나가서 무효예요', '둘 다 나가서 무효예요'],
  no_show: ['상대가 들어오지 않아 무효예요', '상대가 들어오지 않아 무효예요'],
};

export function resultView(s: Pick<BattleState, 'status' | 'winner' | 'endReason'>, myId: string): { title: '이겼어요' | '졌어요' | '무효예요'; reason: string; points: 0 | 5 | 30 } {
  const reason = s.endReason ?? 'timeout';
  if (s.status !== 'finished') return { title: '무효예요', reason: REASON[reason][0], points: 0 };
  if (s.winner === myId) return { title: '이겼어요', reason: REASON[reason][0], points: 30 };
  return { title: '졌어요', reason: REASON[reason][1], points: reason === 'solved' ? 5 : 0 };
}
