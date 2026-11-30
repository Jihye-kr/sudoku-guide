'use client';

import Link from '@/components/link';
import type { ReactNode } from 'react';
import { Icon, ProgressBar, TabBar, TopBar, type IconName } from '@/components/ui';
import { useAccount } from '@/components/account';
import { useBattleWatch } from '@/components/battle-watch';
import { LEVEL_TITLES, STAGE_COUNT } from '@/game/bank';
import { currentLevel, currentStageFor, totalStars } from '@/game/progress';

type CardProps = { href?: string; icon: IconName; title: string; desc: string; progress?: number; foot?: ReactNode; tone: 'brand' | 'surface' | 'off' };

function HomeCard({ href, icon, title, desc, progress, foot, tone }: CardProps) {
  const t = {
    brand: { card: 'bg-primary text-white', icon: 'bg-white/20 text-white', desc: 'text-white' },
    surface: { card: 'bg-surface shadow-card', icon: 'bg-sunken text-brand-strong', desc: 'text-muted' },
    off: { card: 'bg-sunken', icon: 'bg-surface text-muted', desc: 'text-muted' },
  }[tone];
  const body = (
    <>
      <span className={`mb-1 grid h-11 w-11 place-items-center rounded-full ${t.icon}`}><Icon name={icon} size={24} /></span>
      <span className={`text-lg font-bold ${tone === 'surface' ? 'text-plum-800' : ''}`}>{title}</span>
      <span className={`text-sm ${t.desc}`}>{desc}</span>
      {progress !== undefined && (
        <ProgressBar value={progress} onBrand={tone === 'brand'} className="mt-2 w-full" />
      )}
      {foot && <span className={`mt-1 text-caption ${t.desc}`}>{foot}</span>}
    </>
  );
  const cls = `flex flex-col items-center justify-center gap-1 rounded-xl px-5 py-5 text-center ${t.card}`;
  return href ? (
    <Link href={href} className={`${cls} transition-transform duration-[120ms] active:scale-[0.98]`}>{body}</Link>
  ) : (
    <div className={cls} aria-disabled>{body}</div>
  );
}

export default function Home() {
  const { ready, profile, progress: p } = useAccount();
  const battle = useBattleWatch();
  if (!ready) return null;
  const L = currentLevel(p);
  const n = currentStageFor(p, !!profile);
  const cleared = Object.keys(p.stageStars).length;

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col gap-3 px-4 pb-24">
        <div className="my-2 flex flex-col items-center gap-1 text-center">
          <h1 className="font-display text-title">{profile ? `${profile.nickname} 님, 오늘도 한 판 해볼까요?` : '오늘은 어떤 걸 풀어볼까요?'}</h1>
          <p className="text-sm text-muted">기법을 배우고, 스테이지로 실력을 확인해요</p>
        </div>
        <HomeCard
          tone="brand" href={L ? `/learn/${L}` : '/learn'} icon="learn" title="배우기"
          desc="사람이 실제로 쓰는 풀이 기법 6가지"
          progress={p.learnCleared.length / 6}
          foot={L ? `레벨 ${L} · ${LEVEL_TITLES[L]} 배우는 중` : '모든 기법을 배웠어요'}
        />
        <HomeCard
          tone="surface" href={n ? `/stages/${n}` : '/stages'} icon="stage" title="스테이지"
          desc="LV.1부터 100까지 하나씩 깨 나가요"
          progress={cleared / STAGE_COUNT}
          foot={<>{n ? `LV.${n} 도전 중` : profile ? '모두 깼어요' : '로그인하면 LV.11부터 이어서 해요'} · <Icon name="star" size={16} className="text-brand" /> {totalStars(p)}</>}
        />
        <HomeCard tone="surface" href="/battle" icon="bolt" title="친구 대결" desc="친구와 같은 퍼즐로 누가 먼저 푸는지 겨뤄요"
          foot={battle.active ? '진행 중인 대결이 있어요' : profile ? '접속 중인 친구에게 신청해요' : '로그인하면 겨룰 수 있어요'} />
      </main>
      <TabBar active="/" />
    </>
  );
}
