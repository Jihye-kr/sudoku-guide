'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAccount } from '@/components/account';
import { listFriends, type FriendError, type FriendRow } from '@/game/friends';
import { createClient } from '@/lib/supabase/client';

// 로그인한 사용자의 친구 목록(나 포함). 비로그인이거나 enabled=false면 rows는 null.
// 결과는 불러온 계정에 묶어 둔다(다른 탭에서 계정이 바뀌면 이전 계정 목록을 보여주지 않게). 가장 나중 요청만 반영한다.
export function useFriendList(enabled = true) {
  const { profile } = useAccount();
  const uid = enabled ? profile?.id : undefined;
  const sb = useMemo(() => createClient(), []);
  const [got, setGot] = useState<{ uid: string; rows: FriendRow[] | null; error: FriendError | null } | null>(null);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!uid) return;
    const id = ++seq.current;
    const r = await listFriends(sb);
    if (id !== seq.current) return;
    setGot((g) => {
      const prev = g?.uid === uid ? g.rows : null;
      return r.ok ? { uid, rows: r.data, error: null } : { uid, rows: prev, error: r.error };
    });
  }, [sb, uid]);

  useEffect(() => { void reload(); }, [reload]);
  const mine = got && got.uid === uid ? got : null;
  return { sb, rows: mine?.rows ?? null, error: mine?.error ?? null, reload };
}
