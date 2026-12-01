'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { signOut } from '@/app/auth/actions';
import { useAccount } from '@/components/account';
import { BackBar, btn, Icon, useToast } from '@/components/ui';

export default function Me() {
  const { ready, profile, progress, refresh } = useAccount();
  const router = useRouter();
  const [toast, show] = useToast();
  const leaving = useRef(false); // 로그아웃으로 비워진 경우엔 홈으로 가므로 /login으로 보내지 않는다

  useEffect(() => { if (ready && !profile && !leaving.current) router.replace('/login'); }, [ready, profile, router]);
  if (!ready || !profile) return null;

  async function copy() {
    try { await navigator.clipboard.writeText(profile!.friendCode); show('친구 코드를 복사했어요'); }
    catch { show('복사하지 못했어요. 코드를 길게 눌러 복사해 주세요'); }
  }
  async function out() {
    leaving.current = true;
    try {
      const r = await signOut();
      if (!r.ok) throw new Error('signout');
    } catch {
      leaving.current = false;
      show('로그아웃하지 못했어요. 다시 시도해 주세요');
      return;
    }
    router.replace('/');
    void refresh();
  }

  return (
    <>
      <BackBar href="/" title="내 정보" />
      <main className="flex flex-1 flex-col gap-4 px-4 pb-10">
        <div className="flex items-center gap-4 py-2">
          <span aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-primary font-display text-title text-white">
            {profile.nickname.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-title">{profile.nickname}</h1>
            <p className="truncate text-sm text-muted">{profile.email}</p>
          </div>
        </div>

        <section className="flex items-baseline justify-between rounded-xl bg-primary px-5 py-4 text-white">
          <span className="text-sm font-bold">총 승점</span>
          <span className="font-num text-[32px] font-black">{profile.points}<span className="ml-1 font-sans text-base">점</span></span>
        </section>

        <section className="rounded-xl bg-surface p-4 shadow-card">
          <h2 className="mb-2 text-caption font-bold text-brand-strong">기록</h2>
          <dl className="flex flex-col gap-1 text-sm">
            <div className="flex justify-between"><dt>배우기</dt><dd className="font-num font-bold">{progress.learnCleared.length}/6</dd></div>
            <div className="flex justify-between"><dt>스테이지 클리어</dt><dd className="font-num font-bold">{Object.keys(progress.stageStars).length}</dd></div>
          </dl>
        </section>

        <section className="flex items-center justify-between gap-3 rounded-xl bg-surface p-4 shadow-card">
          <div>
            <h2 className="text-caption font-bold text-brand-strong">내 친구 코드</h2>
            <p className="font-num text-[22px] font-black tracking-wider">{profile.friendCode}</p>
          </div>
          <button type="button" onClick={copy} className={btn.sm}><Icon name="copy" size={18} />복사</button>
        </section>

        <button type="button" onClick={out} className="mt-4 inline-flex h-[52px] items-center justify-center rounded-lg text-base font-bold text-danger shadow-[inset_0_0_0_1.5px_var(--color-danger)] active:bg-danger-soft">
          로그아웃
        </button>
      </main>
      {toast}
    </>
  );
}
