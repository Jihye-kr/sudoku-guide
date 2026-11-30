'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Level } from '@/engine/types';
import { classifyAfterFetchError, fetchAccount, submitLevel, submitStage, type Profile, type SubmitResult } from '@/game/account';
import { EMPTY, loadProgress, markNotice as markNoticeIn, recordLevel as recordLevelIn, recordStage as recordStageIn, saveProgress, type Progress } from '@/game/progress';
import { createClient } from '@/lib/supabase/client';

type Account = {
  ready: boolean;
  profile: Profile | null;
  progress: Progress;
  recordStage(n: number, board: string, stars: 1 | 2 | 3): Promise<SubmitResult>;
  recordLevel(L: Level, puzzleIds: string[], boards: string[]): Promise<SubmitResult>;
  markNotice(L: Level): void;
  refresh(): Promise<void>;
};

const Ctx = createContext<Account | null>(null);
const NETWORK: SubmitResult = { ok: false, error: 'network' };
const GUEST_OK: SubmitResult = { ok: true, pointsAdded: 0, points: 0 };

export function AccountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ ready: boolean; profile: Profile | null; progress: Progress; error: boolean }>({ ready: false, profile: null, progress: EMPTY, error: false });
  const sb = useMemo(() => createClient(), []);

  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++seq.current; // 가장 나중에 시작한 불러오기만 상태를 바꾼다
    try {
      const acc = await fetchAccount(sb);
      if (id === seq.current) setState({ ready: true, profile: acc?.profile ?? null, progress: acc?.progress ?? loadProgress(), error: false });
    } catch {
      // 조회 실패. 세션이 있으면 로그인 중이므로 기기 진행도를 보여주거나 쓰지 않는다:
      // 이전에 불러온 계정이 있으면 그대로 두고, 없으면 ready=false(화면은 비어 있음) + error.
      // getSession은 만료된 세션이면 네트워크로 갱신을 시도하므로, 오류가 있으면 로그인 중으로 본다(classifyAfterFetchError).
      let kind: 'guest' | 'signed-in' = 'signed-in';
      try {
        const { data, error } = await sb.auth.getSession();
        kind = classifyAfterFetchError(data.session, error);
      } catch { /* 알 수 없으면 로그인 중으로 */ }
      if (id !== seq.current) return;
      if (kind === 'guest') setState({ ready: true, profile: null, progress: loadProgress(), error: false });
      else setState((s) => (s.profile ? { ...s, error: true } : { ready: false, profile: null, progress: EMPTY, error: true }));
    }
  }, [sb]);

  useEffect(() => {
    void refresh();
    const { data } = sb.auth.onAuthStateChange(() => void refresh());
    return () => data.subscription.unsubscribe();
  }, [sb, refresh]);

  const value = useMemo<Account>(() => ({
    ...state,
    refresh,
    async recordStage(n, board, stars) {
      if (state.error && !state.profile) return NETWORK;
      if (!state.profile) {
        const p = recordStageIn(loadProgress(), n, stars);
        saveProgress(p);
        setState((s) => ({ ...s, progress: p }));
        return GUEST_OK;
      }
      const r = await submitStage(sb, n, board, stars);
      if (r.ok) await refresh();
      return r;
    },
    async recordLevel(L, ids, boards) {
      if (state.error && !state.profile) return NETWORK;
      if (!state.profile) {
        const p = recordLevelIn(loadProgress(), L);
        saveProgress(p);
        setState((s) => ({ ...s, progress: p }));
        return GUEST_OK;
      }
      const r = await submitLevel(sb, L, ids, boards);
      if (r.ok) await refresh();
      return r;
    },
    markNotice(L) {
      const p = markNoticeIn(loadProgress(), L);
      saveProgress(p);
      setState((s) => ({ ...s, progress: { ...s.progress, noticesSeen: p.noticesSeen } }));
    },
  }), [state, sb, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount(): Account {
  const a = useContext(Ctx);
  if (!a) throw new Error('AccountProvider 안에서만 쓸 수 있어요');
  return a;
}
