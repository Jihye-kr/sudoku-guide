'use client';

import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAccount } from '@/components/account';
import { useBattleWatch } from '@/components/battle-watch';
import { useFriendList } from '@/components/friends';
import { btn, LoginBanner, Sheet, TabBar, TopBar, useToast } from '@/components/ui';
import { BATTLE_ERROR_TEXT, cancelBattle, challenge, onlineFriends } from '@/game/battle';
import { LEVEL_TITLES } from '@/game/bank';
import type { Level } from '@/engine/types';

const LEVELS: Level[] = [1, 2, 3, 4, 5, 6];

export default function BattleLobby() {
  const { ready, profile } = useAccount();
  const { sb, rows } = useFriendList();
  const watch = useBattleWatch();
  const router = useRouter();
  const [toast, show] = useToast();
  const [online, setOnline] = useState<Record<string, boolean>>({});
  const [pick, setPick] = useState<{ id: string; nickname: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const uid = profile?.id;
  // 보낸 신청의 남은 초를 보여줄 때만 매초 다시 그린다
  const [, tick] = useState(0);
  const waiting = !!watch.outgoing;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  const loadOnline = useCallback(async () => {
    const r = await onlineFriends(sb);
    if (r.ok) setOnline(Object.fromEntries(r.data.map((f) => [f.id, f.online])));
  }, [sb]);
  useEffect(() => {
    if (!uid) return;
    void loadOnline();
    const t = setInterval(() => void loadOnline(), 15_000);
    return () => clearInterval(t);
  }, [uid, loadOnline]);

  if (!ready) return null;

  async function send(L: Level) {
    if (!pick) return;
    setBusy(true);
    const r = await challenge(sb, pick.id, L);
    setBusy(false);
    setPick(null);
    if (!r.ok) show(BATTLE_ERROR_TEXT[r.error]);
    await watch.reload();
  }
  async function cancel(id: string) {
    setBusy(true);
    const r = await cancelBattle(sb, id);
    setBusy(false);
    if (!r.ok) show(BATTLE_ERROR_TEXT[r.error]);
    await watch.reload();
  }

  const friends = (rows ?? []).filter((r) => r.state === 'friend').sort((a, b) => Number(!!online[b.id]) - Number(!!online[a.id]));
  const { active, outgoing } = watch;
  const locked = !!active || !!outgoing || !!watch.incoming;

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col gap-3 px-4 pb-24">
        <div className="my-2">
          <h1 className="font-display text-title">친구 대결</h1>
          <p className="text-sm text-muted">같은 퍼즐을 먼저 다 맞게 푼 사람이 이겨요. 틀리면 10초 동안 쉬어요.</p>
        </div>
        <LoginBanner>로그인하면 친구와 겨룰 수 있어요</LoginBanner>

        {profile && active && (
          <section className="flex items-center justify-between gap-3 rounded-xl bg-primary p-4 text-white">
            <div>
              <p className="text-caption font-bold">진행 중인 대결</p>
              <p className="font-bold">{watch.nickname(active.challenger === uid ? active.opponent : active.challenger)} 님 · 레벨 {active.level}</p>
            </div>
            <button type="button" onClick={() => router.push(`/battle/${active.id}`)} className="inline-flex h-11 items-center rounded-md bg-surface px-4 text-sm font-bold text-plum-800">이어서 하기</button>
          </section>
        )}

        {profile && outgoing && (
          <section className="flex items-center justify-between gap-3 rounded-xl bg-accent p-4 text-plum-800" aria-live="polite">
            <div>
              <p className="text-caption font-bold">신청을 보냈어요 · {watch.inviteLeft(outgoing)}초</p>
              <p className="font-bold">{watch.nickname(outgoing.opponent)} 님을 기다리는 중 · 레벨 {outgoing.level}</p>
            </div>
            <button type="button" disabled={busy} onClick={() => cancel(outgoing.id)} className="inline-flex h-11 items-center rounded-md bg-surface px-4 text-sm font-bold">취소</button>
          </section>
        )}

        {profile && rows && (
          <section className="rounded-xl bg-surface p-4 shadow-card">
            <h2 className="mb-2 text-caption font-bold text-brand-strong">친구</h2>
            {friends.length === 0 ? (
              <div className="flex flex-col items-start gap-2 py-2">
                <p className="text-sm text-muted">대결하려면 먼저 친구를 추가해요.</p>
                <Link href="/friends" className={btn.sm}>친구 추가하러 가기</Link>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {friends.map((f) => {
                  const on = !!online[f.id];
                  return (
                    <li key={f.id} className="flex min-h-14 items-center gap-3 py-1">
                      <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sunken font-display text-base text-plum-800" aria-hidden>
                        {f.nickname.slice(0, 1).toUpperCase()}
                        {on && <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full bg-success ring-2 ring-surface" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{f.nickname}</span>
                        <span className={`text-caption ${on ? 'text-success' : 'text-muted'}`}>{on ? '접속 중' : '접속 안 함'}</span>
                      </span>
                      <button type="button" disabled={!on || locked || busy} onClick={() => setPick({ id: f.id, nickname: f.nickname })}
                        aria-label={`${f.nickname} 님에게 대결 신청`} className={btn.sm}>대결</button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>

      {pick && (
        <Sheet label="레벨 고르기" onClose={() => setPick(null)}>
          <h2 className="font-display text-title">{pick.nickname} 님과 어떤 레벨로 겨룰까요?</h2>
          <div className="grid grid-cols-2 gap-2">
            {LEVELS.map((L) => (
              <button key={L} type="button" disabled={busy} onClick={() => send(L)}
                className="flex min-h-14 flex-col items-start justify-center rounded-lg bg-surface px-4 py-2 text-left shadow-card active:bg-sunken">
                <span className="text-sm font-bold text-brand">레벨 <span className="font-num">{L}</span></span>
                <span className="text-sm">{LEVEL_TITLES[L]}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      <TabBar active="/" />
      {toast}
    </>
  );
}
