'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAccount } from '@/components/account';
import { useFriendList } from '@/components/friends';
import { btn, Modal, Presence, useToast } from '@/components/ui';
import { appPing, BATTLE_ERROR_TEXT, respondBattle, type BattleRow } from '@/game/battle';
import { LEVEL_TITLES } from '@/game/bank';
import type { Level } from '@/engine/types';
import { createClient } from '@/lib/supabase/client';

const INVITE_MS = 60_000;
const OPEN = ['invited', 'active'];

type Watch = {
  incoming: BattleRow | null; // 나에게 온, 아직 살아 있는 신청
  outgoing: BattleRow | null; // 내가 보낸, 아직 살아 있는 신청
  active: BattleRow | null; // 진행 중인 대결
  inviteLeft: (b: BattleRow) => number; // 신청 남은 초
  nickname: (id: string) => string;
  reload: () => Promise<void>;
};
const Ctx = createContext<Watch | null>(null);
export function useBattleWatch(): Watch {
  const w = useContext(Ctx);
  if (!w) throw new Error('BattleWatch 안에서만 쓸 수 있어요');
  return w;
}

// 로그인한 동안: 앱 접속 신호, 내 대결 행 실시간 구독, 받은 신청 모달, 보낸 신청이 수락되면 대결 화면으로 이동.
export function BattleWatch({ children }: { children: ReactNode }) {
  const { profile } = useAccount();
  const uid = profile?.id;
  const sb = useMemo(() => createClient(), []);
  const router = useRouter();
  const path = usePathname();
  const friends = useFriendList();
  const [rows, setRows] = useState<Record<string, BattleRow>>({});
  const [, setNow] = useState(() => Date.now()); // 신청 만료·모달 남은 초를 위해 이 컴포넌트만 매초 다시 그린다
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  const prev = useRef<Record<string, BattleRow>>({});

  const reload = useCallback(async () => {
    if (!uid) return setRows({});
    const { data } = await sb.from('battles').select('*').in('status', OPEN);
    if (data) setRows(Object.fromEntries((data as BattleRow[]).map((r) => [r.id, r])));
  }, [sb, uid]);

  useEffect(() => {
    if (!uid) { setRows({}); return; }
    void reload();
    void appPing(sb);
    const ping = setInterval(() => void appPing(sb), 20_000);
    const apply = (r: BattleRow) => setRows((m) => {
      const n = { ...m };
      if (OPEN.includes(r.status)) n[r.id] = r; else delete n[r.id];
      return n;
    });
    const ch = sb.channel(`battles:${uid}`);
    for (const col of ['challenger', 'opponent'])
      ch.on('postgres_changes', { event: '*', schema: 'public', table: 'battles', filter: `${col}=eq.${uid}` },
        (p) => p.new && 'id' in p.new && apply(p.new as BattleRow));
    ch.subscribe();
    return () => { clearInterval(ping); void sb.removeChannel(ch); };
  }, [sb, uid, reload]);

  // 신청 남은 초를 세기 위한 시계
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // 보낸 신청이 수락되면(invited → active) 대결 화면으로
  useEffect(() => {
    for (const r of Object.values(rows)) {
      if (r.challenger === uid && r.status === 'active' && prev.current[r.id]?.status === 'invited' && path !== `/battle/${r.id}`)
        router.push(`/battle/${r.id}`);
    }
    prev.current = rows;
  }, [rows, uid, path, router]);

  // 부를 때의 시각으로 센다(이 함수가 매초 바뀌면 useBattleWatch를 쓰는 화면이 매초 다시 그려진다).
  // 기기 시계가 서버보다 늦으면 60을 넘을 수 있어 막는다(만료는 서버가 판정)
  const inviteLeft = useCallback((b: BattleRow) => Math.min(INVITE_MS / 1000, Math.max(0, Math.ceil((Date.parse(b.created_at) + INVITE_MS - Date.now()) / 1000))), []);
  const list = Object.values(rows);
  const live = (r: BattleRow) => r.status === 'invited' && inviteLeft(r) > 0;
  const incoming = list.find((r) => r.opponent === uid && live(r)) ?? null;
  const outgoing = list.find((r) => r.challenger === uid && live(r)) ?? null;

  // 수락 소식을 Realtime으로 놓쳐도 자동 이동하도록, 보낸 신청이 살아 있는 동안 3초마다 다시 불러온다
  const waiting = outgoing?.id;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void reload(), 3000);
    return () => clearInterval(t);
  }, [waiting, reload]);
  const active = list.find((r) => r.status === 'active') ?? null;

  const names = friends.rows;
  const nickname = useCallback((id: string) => names?.find((f) => f.id === id)?.nickname ?? '친구', [names]);
  // 모르는 친구에게서 신청이 오면 친구 목록을 다시 불러온다
  const reloadFriends = friends.reload;
  useEffect(() => {
    if (incoming && names && !names.some((f) => f.id === incoming.challenger)) void reloadFriends();
  }, [incoming, names, reloadFriends]);

  async function respond(accept: boolean) {
    if (!incoming) return;
    setBusy(true);
    const r = await respondBattle(sb, incoming.id, accept);
    setBusy(false);
    if (!r.ok) show(BATTLE_ERROR_TEXT[r.error]);
    else if (r.data === 'expired') show('신청 시간이 지났어요');
    else if (r.data === 'active') router.push(`/battle/${incoming.id}`);
    await reload();
  }

  const value = useMemo<Watch>(() => ({ incoming, outgoing, active, inviteLeft, nickname, reload }), [incoming, outgoing, active, inviteLeft, nickname, reload]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Presence show={!!incoming}>
        {incoming && (
          <Modal label="대결 신청">
            <p className="text-caption font-bold text-brand-strong">대결 신청 · {inviteLeft(incoming)}초</p>
            <h2 className="font-display text-title">{nickname(incoming.challenger)} 님이 대결을 신청했어요</h2>
            <p className="text-sm text-muted">레벨 {incoming.level} · {LEVEL_TITLES[incoming.level as Level]}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={() => respond(false)} className={`${btn.line} flex-1`}>거절</button>
              <button type="button" disabled={busy} onClick={() => respond(true)} className={`${btn.primary} flex-1`}>수락</button>
            </div>
          </Modal>
        )}
      </Presence>
      {toast}
    </Ctx.Provider>
  );
}
