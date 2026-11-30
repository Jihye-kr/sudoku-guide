import { expect, test } from 'vitest';
import { cancelRequest, listFriends, rankBoard, removeFriend, requestFriend, respondFriend, type FriendRow } from '@/game/friends';

type Fake = { data?: unknown; error?: { message: string; code?: string }; throws?: boolean };
const calls: [string, unknown][] = [];
const fakeSb = (f: Fake) =>
  ({
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      if (f.throws) throw new Error('offline');
      return f.error ? { data: null, error: f.error } : { data: f.data ?? null, error: null };
    },
  }) as never;

test('rpc 이름과 인자', async () => {
  calls.length = 0;
  await requestFriend(fakeSb({ data: 'sent' }), 'abc123');
  await respondFriend(fakeSb({}), 'u2', true);
  await removeFriend(fakeSb({}), 'u3');
  await cancelRequest(fakeSb({}), 'u4');
  await listFriends(fakeSb({ data: [] }));
  expect(calls).toEqual([
    ['request_friend', { p_code: 'abc123' }],
    ['respond_friend', { p_from: 'u2', p_accept: true }],
    ['remove_friend', { p_other: 'u3' }],
    ['cancel_request', { p_to: 'u4' }],
    ['friend_list', undefined],
  ]);
});

test('결과와 오류', async () => {
  expect(await requestFriend(fakeSb({ data: 'accepted' }), 'X')).toEqual({ ok: true, data: 'accepted' });
  expect(await requestFriend(fakeSb({ error: { message: 'already_friends' } }), 'X')).toEqual({ ok: false, error: 'already_friends' });
  expect(await requestFriend(fakeSb({ error: { message: 'permission denied', code: '42501' } }), 'X')).toEqual({ ok: false, error: 'not_signed_in' });
  expect(await requestFriend(fakeSb({ error: { message: 'boom' } }), 'X')).toEqual({ ok: false, error: 'network' });
  expect(await removeFriend(fakeSb({ throws: true }), 'u')).toEqual({ ok: false, error: 'network' });
  expect(await respondFriend(fakeSb({}), 'u', false)).toEqual({ ok: true, data: null });
  const rows: FriendRow[] = [{ id: 'a', nickname: '에이', points: 3, state: 'me' }];
  expect(await listFriends(fakeSb({ data: rows }))).toEqual({ ok: true, data: rows });
});

test('순위: 나와 친구만, 동점은 같은 등수', () => {
  const r = rankBoard([
    { id: 'a', nickname: '에이', points: 10, state: 'me' },
    { id: 'b', nickname: '비비', points: 3, state: 'friend' },
    { id: 'c', nickname: '씨씨', points: 10, state: 'friend' },
    { id: 'd', nickname: '디디', points: null, state: 'incoming' },
    { id: 'e', nickname: '이이', points: null, state: 'outgoing' },
  ]);
  expect(r.map((x) => [x.id, x.rank])).toEqual([['a', 1], ['c', 1], ['b', 3]]);
});

test('이미 처리된 요청은 코드 문구가 아니다', async () => {
  const { friendErrorText } = await import('@/game/friends');
  expect(friendErrorText('not_found', 'code')).toBe('그 코드의 친구를 찾지 못했어요');
  expect(friendErrorText('not_found', 'request')).toBe('이미 처리된 요청이에요');
  expect(friendErrorText('network', 'request')).toBe('연결이 불안정해요. 다시 시도해 주세요');
});
