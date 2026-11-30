import type { SupabaseClient } from '@supabase/supabase-js';
import type { Level } from '@/engine/types';
import { loadProgress, type Progress } from './progress';

export type Profile = { id: string; nickname: string; friendCode: string; points: number; email: string };
export type SubmitError = 'not_signed_in' | 'locked' | 'wrong_board' | 'bad_input' | 'network';
export type SubmitResult = { ok: true; pointsAdded: number; points: number } | { ok: false; error: SubmitError };

// 로그인 안 했으면 null. 조회 오류나 프로필 없음은 예외(비로그인으로 오해하지 않게). RLS가 본인 행만 돌려준다. noticesSeen은 이 기기(localStorage)에서 가져온다.
export async function fetchAccount(sb: SupabaseClient): Promise<{ profile: Profile; progress: Progress } | null> {
  const { data: { user }, error } = await sb.auth.getUser();
  // 세션 없음만 비로그인이다. 네트워크 오류 등은 예외로 알린다.
  if (error && error.name !== 'AuthSessionMissingError') throw error;
  if (!user) return null;
  const [pr, st, lv, ex] = await Promise.all([
    sb.from('profiles').select('id, nickname, friend_code, points'),
    sb.from('stage_clears').select('stage, stars'),
    sb.from('level_clears').select('level'),
    sb.from('example_clears').select('level'),
  ]);
  // 배포 중 DB에 example_clears(20261201000003)가 아직 없을 수 있다: 그때만 빈 목록으로 본다.
  const exMissing = !!ex.error && (ex.error.code === '42P01' || ex.error.code === 'PGRST205' || /does not exist|could not find the table/i.test(ex.error.message ?? ''));
  if (pr.error || st.error || lv.error || (ex.error && !exMissing)) throw new Error('fetch_failed');
  const row = pr.data?.[0];
  if (!row) throw new Error('no_profile');
  return {
    profile: { id: row.id, nickname: row.nickname, friendCode: row.friend_code, points: row.points, email: user.email ?? '' },
    progress: {
      learnCleared: (lv.data ?? []).map((r) => r.level as Level),
      examplesDone: (exMissing ? [] : ex.data ?? []).map((r) => r.level as Level),
      stageStars: Object.fromEntries((st.data ?? []).map((r) => [r.stage, r.stars])),
      noticesSeen: loadProgress().noticesSeen,
    },
  };
}

const CODES = ['not_signed_in', 'locked', 'wrong_board', 'bad_input'];
async function submit(sb: SupabaseClient, fn: string, args: object): Promise<SubmitResult> {
  try {
    const { data, error } = await sb.rpc(fn, args);
    if (error) {
      // 세션이 죽어 anon으로 나가면 42501, 만료된 JWT는 PGRST301
      if (error.code === '42501' || error.code === 'PGRST301') return { ok: false, error: 'not_signed_in' };
      return { ok: false, error: CODES.includes(error.message) ? (error.message as SubmitError) : 'network' };
    }
    return { ok: true, pointsAdded: data.points_added, points: data.points };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export const submitStage = (sb: SupabaseClient, n: number, board: string, stars: 1 | 2 | 3) =>
  submit(sb, 'submit_stage', { p_stage: n, p_board: board, p_stars: stars });
export const submitLevel = (sb: SupabaseClient, L: Level, puzzleIds: string[], boards: string[]) =>
  submit(sb, 'submit_level', { p_level: L, p_puzzle_ids: puzzleIds, p_boards: boards });
export const submitExample = (sb: SupabaseClient, L: Level) => submit(sb, 'mark_example', { p_level: L });

// 불러오기 실패 뒤 getSession() 결과로 비로그인인지 판정한다. 세션이 없고 오류도 없거나 세션 없음 오류일 때만 비로그인.
// 그 밖의 오류(만료된 세션의 갱신이 오프라인으로 실패 등)는 로그인 중으로 본다.
export const classifyAfterFetchError = (session: unknown | null, error: { name?: string } | null): 'guest' | 'signed-in' =>
  session || (error && error.name !== 'AuthSessionMissingError') ? 'signed-in' : 'guest';
