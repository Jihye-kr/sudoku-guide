'use client';

import Link from '@/components/link';
import { useState } from 'react';
import { Badge, Icon, LoginBanner, Stars, TabBar, TopBar } from '@/components/ui';
import { useAccount } from '@/components/account';
import type { Level } from '@/engine/types';
import { LEVEL_TITLES, STAGE_COUNT, stageLevel } from '@/game/bank';
import { currentStageFor, GUEST_STAGE_LIMIT, isLevelOpen, isStageOpen, totalStars, type Progress } from '@/game/progress';

const stages = Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);
const LEVELS: Level[] = [1, 2, 3, 4, 5, 6];

function Band({ L, p, signedIn, cur, open, onToggle }: { L: Level; p: Progress; signedIn: boolean; cur: number | null; open: boolean; onToggle: () => void }) {
  const ns = stages.filter((n) => stageLevel(n) === L);
  const cleared = ns.filter((n) => p.stageStars[n]).length;
  const starSum = ns.reduce((a, n) => a + (p.stageStars[n] ?? 0), 0);
  const unlearned = !isLevelOpen(p, L); // 배우기에서 열린 레벨이면 연습을 다 안 했어도 배지 없음
  const head = (
    <>
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <b className="text-sm text-plum-800">LV.{ns[0]}–{ns.at(-1)} · {LEVEL_TITLES[L]}</b>
        {L === 1 && <span className="text-caption text-muted">4×4 → 6×6 → 9×9</span>}
        {unlearned && <Badge tone="danger">안 배운 기법</Badge>}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-caption text-muted">
        {cleared}/{ns.length} · <Icon name="star" size={16} className="text-brand" />{starSum}
        <Icon name="down" size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </span>
    </>
  );
  return (
    <section>
      <button type="button" onClick={onToggle} aria-expanded={open}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left ${open ? '' : 'bg-sunken'}`}>
        {head}
      </button>
      {open && (
        <div className="mt-2 grid grid-cols-5 gap-2">
          {ns.map((n) => {
            const st = p.stageStars[n];
            const unlocked = isStageOpen(p, n, signedIn);
            const cls = 'flex h-14 flex-col items-center justify-center gap-0.5 rounded-md';
            if (!unlocked)
              return (
                <div key={n} aria-label={`LV.${n}, 잠김`} className={`${cls} text-muted outline-2 -outline-offset-2 outline-dashed outline-line`}>
                  <b className="font-num text-sm opacity-60">{n}</b><Icon name="lock" size={16} className="opacity-60" />
                </div>
              );
            const isCur = n === cur;
            return (
              <Link key={n} href={`/stages/${n}`} aria-label={`LV.${n}${st ? `, 별 ${st}개` : isCur ? ', 도전' : ''}`}
                className={`${cls} transition-transform duration-[120ms] active:scale-[0.97] ${isCur ? 'bg-primary text-white shadow-[0_0_0_2.5px_var(--color-accent)]' : 'bg-surface shadow-card'}`}>
                <b className={`font-num text-sm ${isCur ? '' : 'text-plum-800'}`}>{n}</b>
                {isCur ? <span className="text-caption leading-none font-bold">도전</span> : st ? <Stars n={st} size={16} className="[&>svg]:-mx-px" /> : null}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function StagesPage() {
  const { ready, profile, progress: p } = useAccount();
  const cur = ready ? currentStageFor(p, !!profile) : null;
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  if (!ready) return null;
  // 지금 도전 중인 구간만 펼치고 나머지는 접는다. 누르면 바뀐다.
  const curBand = stageLevel(cur ?? (profile ? STAGE_COUNT : GUEST_STAGE_LIMIT));
  const isOpen = (L: Level) => toggled[L] ?? L === curBand;

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col gap-2 px-4 pb-24">
        <div className="mb-1 flex items-end justify-between">
          <h1 className="font-display text-title">스테이지</h1>
          <span className="flex items-center gap-1 rounded-full bg-sunken px-3 py-1 text-caption font-bold text-plum-800">
            <Icon name="star" size={16} className="text-brand" />{totalStars(p)} / {STAGE_COUNT * 3}
          </span>
        </div>
        <LoginBanner>로그인하면 LV.11부터 이어서 할 수 있어요</LoginBanner>
        {LEVELS.map((L) => (
          <Band key={L} L={L} p={p} signedIn={!!profile} cur={cur} open={isOpen(L)} onToggle={() => setToggled({ ...toggled, [L]: !isOpen(L) })} />
        ))}
      </main>
      <TabBar active="/stages" />
    </>
  );
}
