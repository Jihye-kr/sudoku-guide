import type { SupabaseClient } from '@supabase/supabase-js';
import { call } from './rpc';

export type FriendState = 'me' | 'friend' | 'incoming' | 'outgoing';
// points는 나와 친구만 보인다(요청 중인 상대는 null)
export type FriendRow = { id: string; nickname: string; points: number | null; state: FriendState };
export type FriendError = 'not_signed_in' | 'not_found' | 'self' | 'already_friends' | 'already_requested' | 'network';
export type Result<T> = { ok: true; data: T } | { ok: false; error: FriendError };

export const FRIEND_ERROR_TEXT: Record<FriendError, string> = {
  not_signed_in: '다시 로그인해 주세요',
  not_found: '그 코드의 친구를 찾지 못했어요',
  self: '내 코드예요',
  already_friends: '이미 친구예요',
  already_requested: '이미 요청을 보냈어요',
  network: '연결이 불안정해요. 다시 시도해 주세요',
};

// 받은·보낸 요청에 대한 not_found는 그 사이 상대가 처리한 경우다
export const friendErrorText = (e: FriendError, ctx: 'code' | 'request') =>
  e === 'not_found' && ctx === 'request' ? '이미 처리된 요청이에요' : FRIEND_ERROR_TEXT[e];

const KNOWN = ['not_found', 'self', 'already_friends', 'already_requested'] as const;
const rpc = <T>(sb: SupabaseClient, fn: string, args?: object) => call<T, (typeof KNOWN)[number]>(sb, fn, KNOWN, args);

export const listFriends = (sb: SupabaseClient) => rpc<FriendRow[]>(sb, 'friend_list');
export const requestFriend = (sb: SupabaseClient, code: string) => rpc<'sent' | 'accepted'>(sb, 'request_friend', { p_code: code });
export const respondFriend = (sb: SupabaseClient, fromId: string, accept: boolean) => rpc<null>(sb, 'respond_friend', { p_from: fromId, p_accept: accept });
export const cancelRequest = (sb: SupabaseClient, toId: string) => rpc<null>(sb, 'cancel_request', { p_to: toId });
export const removeFriend = (sb: SupabaseClient, otherId: string) => rpc<null>(sb, 'remove_friend', { p_other: otherId });

// 나와 친구만, 승점 내림차순. 동점은 같은 등수, 다음 등수는 건너뛴다(1, 1, 3).
export function rankBoard(rows: FriendRow[]): (FriendRow & { points: number; rank: number })[] {
  const list = rows.filter((r) => r.state === 'me' || r.state === 'friend').map((r) => ({ ...r, points: r.points ?? 0 })).sort((a, b) => b.points - a.points);
  return list.map((r) => ({ ...r, rank: list.findIndex((x) => x.points === r.points) + 1 }));
}
