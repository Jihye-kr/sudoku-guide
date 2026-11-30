'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAccount } from '@/components/account';
import { listFriends, type FriendError, type FriendRow } from '@/game/friends';
import { createClient } from '@/lib/supabase/client';

// 로그인한 사용자의 친구 목록(나 포함). 비로그인이면 rows는 null.
export function useFriendList() {
  const { profile } = useAccount();
  const uid = profile?.id;
  const sb = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<FriendRow[] | null>(null);
  const [error, setError] = useState<FriendError | null>(null);

  const reload = useCallback(async () => {
    if (!uid) return;
    const r = await listFriends(sb);
    if (r.ok) { setRows(r.data); setError(null); } else setError(r.error);
  }, [sb, uid]);

  useEffect(() => { void reload(); }, [reload]);
  return { sb, rows: uid ? rows : null, error, reload };
}
