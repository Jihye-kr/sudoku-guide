import { expect, test } from 'vitest';
import { classifyAfterFetchError, fetchAccount, submitExample, submitLevel, submitStage } from '@/game/account';

type Fake = {
  userError?: { name: string; message: string };
  user?: { id: string; email: string } | null;
  profiles?: object[]; stage_clears?: object[]; level_clears?: object[]; example_clears?: object[];
  errors?: Partial<Record<'profiles' | 'stage_clears' | 'level_clears' | 'example_clears', { message: string; code?: string }>>;
  rpc?: unknown; rpcError?: { message: string; code?: string }; rpcThrows?: boolean;
};
// from(t).select()와 rpc(name, args)만 흉내 낸 가짜. select 결과는 await할 수 있다.
const calls: [string, unknown][] = [];
const fakeSb = (f: Fake) =>
  ({
    auth: { getUser: async () => ({ data: { user: f.user ?? null }, error: f.userError ?? null }) },
    from: (t: 'profiles' | 'stage_clears' | 'level_clears' | 'example_clears') => ({ select: async () => (f.errors?.[t] ? { data: null, error: f.errors[t] } : { data: f[t] ?? [], error: null }) }),
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      if (f.rpcThrows) throw new Error('offline');
      return f.rpcError ? { data: null, error: f.rpcError } : { data: f.rpc, error: null };
    },
  }) as never;

test('행을 Progress로 바꾼다', async () => {
  const sb = fakeSb({ user: { id: 'u', email: 'a@b.c' }, profiles: [{ id: 'u', nickname: '지혜', friend_code: 'K7Q2M9', points: 13 }],
    stage_clears: [{ stage: 1, stars: 3 }, { stage: 2, stars: 1 }], level_clears: [{ level: 1 }], example_clears: [{ level: 1 }, { level: 2 }] });
  expect(await fetchAccount(sb)).toEqual({ profile: { id: 'u', nickname: '지혜', friendCode: 'K7Q2M9', points: 13, email: 'a@b.c' },
    progress: { learnCleared: [1], examplesDone: [1, 2], stageStars: { 1: 3, 2: 1 }, noticesSeen: [] } });
});
test('로그인 안 했으면 null', async () => expect(await fetchAccount(fakeSb({ user: null }))).toBeNull());
test('DB 오류 메시지를 코드로', async () => {
  expect(await submitStage(fakeSb({ rpcError: { message: 'wrong_board' } }), 1, '1'.repeat(81), 3)).toEqual({ ok: false, error: 'wrong_board' });
  expect(await submitStage(fakeSb({ rpcError: { message: 'boom' } }), 1, '1'.repeat(81), 3)).toEqual({ ok: false, error: 'network' });
  expect(await submitStage(fakeSb({ rpcThrows: true }), 1, '1'.repeat(81), 3)).toEqual({ ok: false, error: 'network' });
  expect(await submitStage(fakeSb({ rpc: { stars: 3, points_added: 3, points: 16 } }), 1, '1'.repeat(81), 3)).toEqual({ ok: true, pointsAdded: 3, points: 16 });
});

test('rpc 이름과 인자', async () => {
  calls.length = 0;
  const sb = fakeSb({ rpc: { stars: 3, points_added: 3, points: 16 } });
  await submitStage(sb, 2, 'b', 3);
  expect(calls.at(-1)).toEqual(['submit_stage', { p_stage: 2, p_board: 'b', p_stars: 3 }]);
  expect(await submitLevel(fakeSb({ rpc: { points_added: 10, points: 13 } }), 1, ['a'], ['b'])).toEqual({ ok: true, pointsAdded: 10, points: 13 });
  await submitLevel(sb, 1, ['a'], ['b']);
  expect(calls.at(-1)).toEqual(['submit_level', { p_level: 1, p_puzzle_ids: ['a'], p_boards: ['b'] }]);
});
test('조회 오류는 null이 아니라 예외', async () => {
  const user = { id: 'u', email: 'a@b.c' };
  const profiles = [{ id: 'u', nickname: 'x', friend_code: 'K', points: 0 }];
  await expect(fetchAccount(fakeSb({ user, profiles, errors: { stage_clears: { message: 'x' } } }))).rejects.toThrow();
  await expect(fetchAccount(fakeSb({ user, profiles, errors: { level_clears: { message: 'x' } } }))).rejects.toThrow();
  await expect(fetchAccount(fakeSb({ user, profiles, errors: { profiles: { message: 'x' } } }))).rejects.toThrow();
  await expect(fetchAccount(fakeSb({ user, profiles, errors: { example_clears: { message: 'x' } } }))).rejects.toThrow();
  await expect(fetchAccount(fakeSb({ user, profiles: [] }))).rejects.toThrow();
});
test('data가 객체가 아니면 network', async () => {
  expect(await submitStage(fakeSb({ rpc: null }), 1, 'b', 1)).toEqual({ ok: false, error: 'network' });
});
test('getUser 네트워크 오류는 예외, 세션 없음은 null', async () => {
  await expect(fetchAccount(fakeSb({ userError: { name: 'AuthRetryableFetchError', message: 'offline' } }))).rejects.toThrow();
  expect(await fetchAccount(fakeSb({ userError: { name: 'AuthSessionMissingError', message: 'no session' } }))).toBeNull();
});
test('불러오기 실패 뒤 세션 판정', () => {
  expect(classifyAfterFetchError(null, null)).toBe('guest');
  expect(classifyAfterFetchError({ access_token: 't' }, null)).toBe('signed-in');
  expect(classifyAfterFetchError(null, { name: 'AuthSessionMissingError' })).toBe('guest');
  expect(classifyAfterFetchError(null, { name: 'AuthRetryableFetchError' })).toBe('signed-in');
});

test('권한 없음/만료된 JWT는 not_signed_in', async () => {
  for (const code of ['42501', 'PGRST301'])
    expect(await submitStage(fakeSb({ rpcError: { message: 'x', code } }), 1, 'b', 1)).toEqual({ ok: false, error: 'not_signed_in' });
});

test('submitExample은 mark_example을 부른다', async () => {
  calls.length = 0;
  expect(await submitExample(fakeSb({ rpc: { points_added: 0, points: 13 } }), 2)).toEqual({ ok: true, pointsAdded: 0, points: 13 });
  expect(calls.at(-1)).toEqual(['mark_example', { p_level: 2 }]);
  expect(await submitExample(fakeSb({ rpcError: { message: 'locked' } }), 3)).toEqual({ ok: false, error: 'locked' });
});

test('example_clears 표가 아직 없으면 examplesDone은 [] (다른 오류는 예외)', async () => {
  const user = { id: 'u', email: 'a@b.c' };
  const profiles = [{ id: 'u', nickname: 'x', friend_code: 'K', points: 0 }];
  for (const e of [
    { code: '42P01', message: 'relation "public.example_clears" does not exist' },
    { code: 'PGRST205', message: "Could not find the table 'public.example_clears' in the schema cache" },
  ]) {
    const r = await fetchAccount(fakeSb({ user, profiles, errors: { example_clears: e } }));
    expect(r?.progress.examplesDone).toEqual([]);
  }
  await expect(fetchAccount(fakeSb({ user, profiles, errors: { example_clears: { message: 'boom' } } }))).rejects.toThrow();
});
