'use client';

import Link from '@/components/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAccount } from '@/components/account';
import { Board } from '@/components/Board';
import { NumberPad, ToolBar } from '@/components/NumberPad';
import { BackBar, btn, Modal, ProgressBar, useToast } from '@/components/ui';
import { parse } from '@/engine/board';
import { BATTLE_ERROR_TEXT, closedText, battlePing, battleState, claimDisconnect, forfeit, play, resultView, secondsLeft, type BattleState } from '@/game/battle';
import { keyCommand } from '@/game/keys';
import { createClient } from '@/lib/supabase/client';

const PING_MS = 5000;
const LEFT_WARN_S = 45; // 상대 신호가 이만큼 오래되면 끊김 안내
const LEFT_WIN_S = 60;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function BattlePage() {
  const { id } = useParams<{ id: string }>();
  const { ready, profile, refresh: refreshAccount } = useAccount();
  const sb = useMemo(() => createClient(), []);
  const [toast, show] = useToast();
  const [st, setSt] = useState<{ s: BattleState; at: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selected, setSelected] = useState<number | null>(null);
  const [memo, setMemo] = useState(false);
  const [notes, setNotes] = useState<number[]>(() => Array(81).fill(0));
  const [pending, setPending] = useState<{ cell: number; digit: number } | null>(null);
  const [flash, setFlash] = useState<{ cell: number; digit: number } | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const claiming = useRef(false);

  const load = useCallback(async () => {
    const r = await battleState(sb, id);
    if (r.ok) { setSt({ s: r.data, at: Date.now() }); setErr(null); }
    else setErr(BATTLE_ERROR_TEXT[r.error]);
  }, [sb, id]);

  const status = st?.s.status;
  const live = status === 'active' || status === 'invited';

  const uid = profile?.id;
  // 처음 불러오기 + 신호. 대결이 살아 있는 동안 5초마다 상태(상대 신호 시각 포함)를 다시 받고, 진행 중이면 신호도 보낸다.
  // (수락 전 신호는 서버가 무시한다)
  useEffect(() => {
    if (!uid) return;
    void battlePing(sb, id).then(load);
  }, [sb, id, uid, load]);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => void (status === 'active' ? battlePing(sb, id).then(load) : load()), PING_MS);
    return () => clearInterval(t);
  }, [sb, id, live, status, load]);
  // 공개 행이 바뀌면(상대 진행·종료) 바로 다시 받는다
  useEffect(() => {
    if (!uid) return;
    const ch = sb.channel(`battle:${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'battles', filter: `id=eq.${id}` }, () => void load())
      .subscribe();
    return () => void sb.removeChannel(ch);
  }, [sb, id, uid, load]);
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const s = st?.s;
  const serverNow = s ? Date.parse(s.now) + (nowMs - st!.at) : 0;
  const left = (iso: string | null) => (s && iso ? secondsLeft(iso, s.now, st!.at, nowMs) : 0);
  const startIn = s?.status === 'active' ? left(s.startsAt) : 0;
  const lockIn = left(s?.me.lockUntil ?? null);
  const oppGone = s && s.status === 'active' && s.opp.seenAt ? Math.floor((serverNow - Date.parse(s.opp.seenAt)) / 1000) : 0;
  const winIn = Math.max(0, LEFT_WIN_S - oppGone);
  const over = s && !live;
  const canPlay = s?.status === 'active' && startIn === 0 && lockIn === 0 && !pending;

  // 상대가 60초 넘게 끊기면 끊김 승리를 요청한다
  useEffect(() => {
    if (!s || s.status !== 'active' || oppGone < LEFT_WIN_S || claiming.current) return;
    claiming.current = true;
    void claimDisconnect(sb, id).then(load).finally(() => { claiming.current = false; });
  }, [s, oppGone, sb, id, load]);

  // 끝나면 승점을 다시 받는다
  useEffect(() => { if (over) void refreshAccount(); }, [over, refreshAccount]);

  const grid = useMemo(() => {
    if (!s) return Array(81).fill(0);
    const g = parse(s.me.board);
    const extra = pending ?? flash;
    if (extra) g[extra.cell] = extra.digit;
    return g;
  }, [s, pending, flash]);
  const given = useMemo(() => (s?.puzzle ? parse(s.puzzle).map((v) => v !== 0) : []), [s]);

  async function input(digit: number) {
    if (selected === null || !s || grid[selected] !== 0) return;
    if (memo) {
      setNotes((n) => n.map((m, i) => (i === selected ? m ^ (1 << digit) : m)));
      return;
    }
    if (!canPlay) return;
    const cell = selected;
    setPending({ cell, digit });
    const r = await play(sb, id, cell, digit);
    setPending(null);
    if (!r.ok) { show(BATTLE_ERROR_TEXT[r.error]); return void load(); }
    if (r.data.result === 'wrong') {
      setFlash({ cell, digit });
      setTimeout(() => setFlash(null), 600);
    }
    if (r.data.result === 'correct') setNotes((n) => n.map((m, i) => (i === cell ? 0 : m)));
    await load();
  }

  // 키보드: 숫자, 방향키, 메모
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const cmd = keyCommand(e);
    if (!cmd || over) return;
    e.preventDefault();
    if (cmd.type === 'digit') void input(cmd.digit);
    else if (cmd.type === 'memo') setMemo((m) => !m);
    else if (cmd.type === 'move') {
      const cur = selected ?? 0;
      const next = cur + cmd.delta;
      const sameRow = Math.abs(cmd.delta) === 1 ? Math.floor(next / 9) === Math.floor(cur / 9) : true;
      if (selected === null) setSelected(0);
      else if (next >= 0 && next < 81 && sameRow) setSelected(next);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (!ready) return null;
  if (!profile || err) {
    return (
      <>
        <BackBar href="/battle" title="친구 대결" />
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <p>{profile ? err : '로그인해야 대결할 수 있어요'}</p>
          <Link href={profile ? '/battle' : '/login'} className={btn.primary}>{profile ? '로비로' : '로그인'}</Link>
        </main>
      </>
    );
  }
  if (!s) return null;
  if (!s.puzzle) {
    return (
      <>
        <BackBar href="/battle" title={`레벨 ${s.level} 대결`} />
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <p>{s.status === 'invited' ? `${s.opp.nickname} 님이 수락하기를 기다리는 중이에요`
            : s.status === 'declined' || s.status === 'cancelled' || s.status === 'expired' ? closedText(s.status) : '시작하지 않은 대결이에요'}</p>
          <Link href="/battle" className={btn.primary}>로비로</Link>
        </main>
      </>
    );
  }

  const mine = s.me.filled / s.blanks;
  const theirs = s.opp.filled / s.blanks;
  const elapsed = s.startsAt ? Math.max(0, Math.floor((serverNow - Date.parse(s.startsAt)) / 1000)) : 0;
  const remain = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => 9 - grid.filter((v) => v === d).length);
  const view = over ? resultView(s, profile.id) : null;

  return (
    <>
      <BackBar href="/battle" title={`레벨 ${s.level} 대결`} right={
        s.status === 'active' && (confirmQuit ? (
          <div className="flex gap-1">
            <button type="button" onClick={() => setConfirmQuit(false)} className="inline-flex h-11 items-center px-2 text-sm text-muted">계속</button>
            <button type="button" onClick={() => void forfeit(sb, id).then(load)} className="inline-flex h-11 items-center rounded-md bg-danger-soft px-3 text-sm font-bold text-danger">포기하기</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmQuit(true)} className="inline-flex h-11 items-center px-3 text-sm font-bold text-danger">포기</button>
        ))
      } />
      <main className="flex flex-1 flex-col gap-2 px-4 pb-8">
        <section className="flex flex-col gap-1.5 rounded-xl bg-surface p-3 shadow-card" aria-label="진행률">
          <div className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0 truncate font-bold">나</span>
            <ProgressBar value={mine} className="flex-1" />
            <span className="w-12 text-right font-num text-caption">{s.me.filled}/{s.blanks}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0 truncate font-bold">{s.opp.nickname}</span>
            <ProgressBar value={theirs} className="flex-1" />
            <span className="w-12 text-right font-num text-caption">{s.opp.filled}/{s.blanks}</span>
          </div>
          <div className="flex justify-between text-caption text-muted">
            <span>대결 중에 화면을 떠나면 60초 뒤 져요</span>
            <span className="font-num">{mmss(elapsed)}</span>
          </div>
        </section>

        {s.status === 'active' && oppGone >= LEFT_WARN_S && (
          <div role="status" className="rounded-lg bg-accent px-4 py-2 text-sm text-plum-800">상대 연결이 끊겼어요 · {winIn}초 뒤 승리</div>
        )}

        <div className="relative">
          <Board
            grid={grid}
            given={(c) => given[c]}
            wrong={(c) => flash?.cell === c}
            marks={notes}
            selected={selected}
            onSelect={over ? undefined : setSelected}
          />
          {(startIn > 0 || lockIn > 0) && (
            <div aria-live="polite" className="anim-fade absolute inset-0 grid place-items-center rounded-lg bg-scrim">
              {startIn > 0 ? (
                <span key={startIn} className="anim-pop font-num text-[96px] font-black text-white">{startIn}</span>
              ) : (
                <span className="rounded-full bg-danger px-5 py-2 text-sm font-bold text-white">10초 동안 입력할 수 없어요 · <span className="font-num">{lockIn}</span></span>
              )}
            </div>
          )}
        </div>
        <ToolBar tools={['memo']} on={{ memo }} disabled={{ memo: !!over }} onTool={() => setMemo((m) => !m)} />
        <NumberPad left={remain} onDigit={(d) => void input(d)} disabled={!!over || startIn > 0 || lockIn > 0} />
      </main>

      {view && (
        <Modal label="대결 결과">
          <h2 className="font-display text-display text-brand-strong">{view.title}</h2>
          <p className="text-sm">{view.reason}</p>
          <p className="font-num text-title font-black">+{view.points}<span className="ml-1 text-base">점</span></p>
          <Link href="/battle" className={btn.primary}>로비로</Link>
        </Modal>
      )}
      {toast}
    </>
  );
}
