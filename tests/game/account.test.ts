import { expect, test } from 'vitest';
import { fetchAccount, submitStage } from '@/game/account';

type Fake = {
  user?: { id: string; email: string } | null;
  profiles?: object[]; stage_clears?: object[]; level_clears?: object[];
  rpc?: object; rpcError?: { message: string }; rpcThrows?: boolean;
};
// from(t).select()와 rpc(name, args)만 흉내 낸 가짜. select 결과는 await할 수 있다.
const fakeSb = (f: Fake) =>
  ({
    auth: { getUser: async () => ({ data: { user: f.user ?? null } }) },
    from: (t: 'profiles' | 'stage_clears' | 'level_clears') => ({ select: async () => ({ data: f[t] ?? [], error: null }) }),
    rpc: async () => {
      if (f.rpcThrows) throw new Error('offline');
      return f.rpcError ? { data: null, error: f.rpcError } : { data: f.rpc, error: null };
    },
  }) as never;

test('행을 Progress로 바꾼다', async () => {
  const sb = fakeSb({ user: { id: 'u', email: 'a@b.c' }, profiles: [{ id: 'u', nickname: '지혜', friend_code: 'K7Q2M9', points: 13 }],
    stage_clears: [{ stage: 1, stars: 3 }, { stage: 2, stars: 1 }], level_clears: [{ level: 1 }] });
  expect(await fetchAccount(sb)).toEqual({ profile: { id: 'u', nickname: '지혜', friendCode: 'K7Q2M9', points: 13, email: 'a@b.c' },
    progress: { learnCleared: [1], stageStars: { 1: 3, 2: 1 }, noticesSeen: [] } });
});
test('로그인 안 했으면 null', async () => expect(await fetchAccount(fakeSb({ user: null }))).toBeNull());
test('DB 오류 메시지를 코드로', async () => {
  expect(await submitStage(fakeSb({ rpcError: { message: 'wrong_board' } }), 1, '1'.repeat(81), 3)).toEqual({ ok: false, error: 'wrong_board' });
  expect(await submitStage(fakeSb({ rpcError: { message: 'boom' } }), 1, '1'.repeat(81), 3)).toEqual({ ok: false, error: 'network' });
  expect(await submitStage(fakeSb({ rpcThrows: true }), 1, '1'.repeat(81), 3)).toEqual({ ok: false, error: 'network' });
  expect(await submitStage(fakeSb({ rpc: { stars: 3, points_added: 3, points: 16 } }), 1, '1'.repeat(81), 3)).toEqual({ ok: true, pointsAdded: 3, points: 16 });
});
