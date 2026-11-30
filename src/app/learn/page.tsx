'use client';

import Link from '@/components/link';
import { useState } from 'react';
import { LESSONS } from '@/content/lessons';
import type { Level } from '@/engine/types';
import { currentLevel, isLevelOpen } from '@/game/progress';
import { btn, Icon, LoginBanner, Presence, Sheet, TabBar, TopBar } from '@/components/ui';
import { useAccount } from '@/components/account';

// 아래(레벨 1)에서 위(마스터)로 올라가는 길. 좌표는 와이어프레임 그대로(304×452).
const P: [number, number][] = [[214, 425], [90, 360], [214, 295], [90, 230], [214, 165], [90, 100], [152, 40]];
const seg = (k: number) => {
  const [a, b] = [P[k], P[k + 1]];
  const d = (a[1] - b[1]) * 0.55;
  return ` C${a[0]} ${a[1] - d},${b[0]} ${b[1] + d},${b[0]} ${b[1]}`;
};
const pathTo = (k: number) => `M${P[0][0]} ${P[0][1]}` + Array.from({ length: k }, (_, i) => seg(i)).join('');
const DECO: [number, number, string][] = [[14, 30, '5'], [250, 50, '9'], [22, 180, '2'], [262, 230, '7'], [150, 128, '3'], [150, 392, '8'], [24, 300, '1'], [266, 360, '4']];
const LEVELS: Level[] = [1, 2, 3, 4, 5, 6];

export default function LearnPage() {
  const { ready, progress: p } = useAccount();
  const [peek, setPeek] = useState<Level | null>(null);
  if (!ready) return null;
  const cur = currentLevel(p);
  const passed = p.learnCleared.length;
  const reached = cur ? cur - 1 : 6; // 핑크로 칠할 길 구간 수

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col px-4 pb-40">
        <div className="mb-1 flex items-end justify-between">
          <h1 className="font-display text-title">배우기</h1>
          <span className="rounded-full bg-sunken px-3 py-1 text-caption font-bold text-plum-800">{passed} / 6 통과</span>
        </div>

        <LoginBanner>로그인하면 진행도가 계정에 저장되고 승점을 받아요</LoginBanner>
        <div className="relative mx-auto h-[452px] w-[304px]">
          {DECO.map(([x, y, n]) => (
            <span key={`${x}-${y}`} aria-hidden className="pointer-events-none absolute font-num text-[30px] font-black text-brand opacity-10" style={{ left: x, top: y }}>{n}</span>
          ))}
          <svg aria-hidden className="absolute inset-0" viewBox="0 0 304 452" fill="none">
            <path d={pathTo(6)} stroke="var(--color-cream-200)" strokeWidth="16" strokeLinecap="round" />
            <path d={pathTo(6)} stroke="#fff" strokeWidth="2" strokeDasharray="5 9" strokeLinecap="round" />
            {reached > 0 && <path d={pathTo(reached)} stroke="var(--color-brand)" strokeWidth="16" strokeLinecap="round" />}
            {reached > 0 && <path d={pathTo(reached)} stroke="var(--color-accent)" strokeWidth="2.5" strokeDasharray="5 9" strokeLinecap="round" />}
          </svg>

          {LEVELS.map((L, i) => {
            const [x, y] = P[i];
            const done = p.learnCleared.includes(L);
            const open = isLevelOpen(p, L);
            const isCur = L === cur;
            const practiceLeft = !done && p.examplesDone.includes(L); // 같이 풀기만 마침
            const right = x > 150;
            const size = isCur ? 70 : 58;
            const node = `absolute grid place-items-center font-num font-black transition-transform duration-[120ms] active:scale-[0.97] ${
              isCur ? 'rounded-[20px] bg-plum-800 text-[32px] text-white shadow-[0_6px_0_var(--color-plum-900),0_0_0_5px_var(--color-accent),0_0_0_12px_var(--color-glow)]'
              : done ? 'rounded-lg bg-brand text-[26px] text-white shadow-node'
              : open ? 'rounded-lg bg-surface text-[26px] text-plum-800 shadow-[0_5px_0_var(--color-cream-200)]'
              : 'rounded-lg bg-sunken text-[26px] text-pink-200 shadow-[0_5px_0_var(--color-cream-200)] outline-2 -outline-offset-2 outline-dashed outline-line'}`;
            const style = { left: x - size / 2, top: y - size / 2, width: size, height: size };
            const label = `레벨 ${L} ${LESSONS[L].title}, ${done ? '통과' : isCur ? '지금 레벨' : open ? '열림' : '잠김'}${practiceLeft ? ', 연습 남음' : ''}`;
            const badge = (done || !open) && (
              <span className={`absolute -top-2 -right-2 grid h-6 w-6 place-items-center rounded-full shadow-[0_0_0_2.5px_var(--color-bg)] ${done ? 'bg-accent text-plum-800' : 'bg-surface text-muted'}`}>
                <Icon name={done ? 'check' : 'lock'} size={16} />
              </span>
            );
            return (
              <div key={L}>
                {open ? (
                  <Link href={`/learn/${L}`} aria-label={label} className={node} style={style}>{L}{badge}</Link>
                ) : (
                  <button type="button" aria-label={label} onClick={() => setPeek(L)} className={node} style={style}>{L}{badge}</button>
                )}
                <div className={`absolute w-[120px] -translate-y-1/2 text-caption text-muted ${right ? 'text-right' : ''}`} style={{ left: right ? x - 158 : x + 44, top: y }}>
                  {isCur && <span className="mb-1 inline-block rounded-full bg-accent px-2 py-0.5 font-bold text-plum-800 shadow-[0_2px_0_var(--color-plum-800)]">지금 여기</span>}
                  <b className={`block text-sm ${open ? 'text-plum-800' : 'text-muted'}`}>{LESSONS[L].title}</b>
                  {done ? '통과' : practiceLeft ? '연습 남음' : isCur || open ? '' : '잠김'}
                </div>
              </div>
            );
          })}
          <div aria-hidden className={`absolute grid h-[62px] w-[62px] place-items-center rounded-full ${cur ? 'bg-sunken text-pink-200' : 'bg-accent text-plum-800'} shadow-[0_5px_0_var(--color-cream-200)]`} style={{ left: 152 - 31, top: 40 - 31 }}>
            <Icon name="rank" size={28} />
          </div>
          <div className="absolute w-[100px] -translate-y-1/2 text-caption text-muted" style={{ left: 196, top: 40 }}>
            <b className="block text-sm text-plum-800">마스터</b>6개 기법 완주
          </div>
        </div>
      </main>

      {/* 이어서 하기 바: 탭 바 바로 위에 고정 */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-[480px] px-4 pb-2">
        <div className="flex items-center gap-3 rounded-lg bg-surface py-2 pr-2 pl-3 shadow-float">
          {cur ? (
            <>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-plum-800 font-num text-xl font-black text-white">{cur}</span>
              <b className="min-w-0 flex-1 truncate text-sm text-plum-800">{LESSONS[cur].title}</b>
              <Link href={`/learn/${cur}`} className={btn.sm}>이어서 <Icon name="arrow" size={16} /></Link>
            </>
          ) : (
            <>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-accent text-plum-800"><Icon name="party" size={24} /></span>
              <b className="flex-1 text-sm text-plum-800">모든 기법을 배웠어요!</b>
              <Link href="/stages" className={btn.sm}>스테이지 <Icon name="arrow" size={16} /></Link>
            </>
          )}
        </div>
      </div>
      <TabBar active="/learn" />

      <Presence show={!!peek}>{peek && (
        <Sheet label={`레벨 ${peek} 미리보기`} onClose={() => setPeek(null)}>
          <div className="flex items-center gap-3">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-sunken font-num text-[26px] font-black text-pink-200">{peek}</span>
            <div>
              <div className="text-caption text-muted">레벨 {peek} · 잠김</div>
              <b className="text-lg">{LESSONS[peek].title}</b>
            </div>
          </div>
          <p className="text-sm leading-relaxed">{LESSONS[peek].summary}</p>
          <p className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm text-plum-800"><Icon name="lock" size={16} />레벨 {peek - 1} &apos;{LESSONS[(peek - 1) as Level].title}&apos; 같이 풀기를 마치면 열려요</p>
          {cur && <Link href={`/learn/${cur}`} className={btn.primary}>레벨 {cur} 이어서 하기 <Icon name="arrow" size={20} /></Link>}
        </Sheet>
      )}</Presence>
    </>
  );
}
