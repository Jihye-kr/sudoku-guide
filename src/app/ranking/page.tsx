'use client';

import Link from '@/components/link';
import { useAccount } from '@/components/account';
import { useFriendList } from '@/components/friends';
import { btn, LoginBanner, TabBar, TopBar } from '@/components/ui';
import { FRIEND_ERROR_TEXT, rankBoard } from '@/game/friends';

export default function RankingPage() {
  const { ready, profile } = useAccount();
  const { rows, error, reload } = useFriendList();
  if (!ready) return null;
  const board = rows ? rankBoard(rows) : [];

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col gap-3 px-4 pb-24">
        <div className="my-2">
          <h1 className="font-display text-title">친구 순위</h1>
          <p className="text-sm text-muted">대결과 레벨 통과로 쌓은 승점이에요</p>
        </div>
        <LoginBanner>로그인하면 친구들과 승점을 겨뤄요</LoginBanner>

        {profile && error && !rows && (
          <div role="alert" className="flex items-center justify-between gap-2 rounded-lg bg-danger-soft px-4 py-2 text-sm text-danger">
            <span>{FRIEND_ERROR_TEXT[error]}</span>
            <button type="button" onClick={() => void reload()} className="inline-flex h-11 items-center px-2 font-bold underline underline-offset-4">다시 시도</button>
          </div>
        )}

        {rows && (
          <ol className="flex flex-col gap-2">
            {board.map((r) => {
              const me = r.state === 'me';
              return (
                <li key={r.id} aria-current={me ? 'true' : undefined}
                  className={`flex min-h-14 items-center gap-3 rounded-xl px-4 py-2 ${me ? 'bg-primary text-white' : 'bg-surface shadow-card'}`}>
                  <span className={`w-7 shrink-0 text-center font-num text-lg font-black ${me ? '' : r.rank <= 3 ? 'text-brand' : 'text-muted'}`}>{r.rank}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{r.nickname}{me && <span className="ml-1 text-caption font-medium">(나)</span>}</span>
                  <span className="font-num font-bold">{r.points.toLocaleString('ko-KR')}<span className="ml-0.5 font-sans text-caption">점</span></span>
                </li>
              );
            })}
          </ol>
        )}

        {rows && board.length === 1 && (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-sunken p-5 text-center">
            <p className="text-sm">친구를 추가하면 여기서 순위를 겨뤄요</p>
            <Link href="/friends" className={btn.sm}>친구 추가하러 가기</Link>
          </div>
        )}
      </main>
      <TabBar active="/ranking" />
    </>
  );
}
