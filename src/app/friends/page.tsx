'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useAccount } from '@/components/account';
import { useFriendList } from '@/components/friends';
import { btn, Icon, LoginBanner, TabBar, TopBar, useToast } from '@/components/ui';
import { cancelRequest, FRIEND_ERROR_TEXT, friendErrorText, removeFriend, requestFriend, respondFriend, type FriendRow, type Result } from '@/game/friends';

const small = 'inline-flex h-11 items-center justify-center rounded-md px-3 text-sm font-bold';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-surface p-4 shadow-card">
      <h2 className="mb-2 text-caption font-bold text-brand-strong">{title}</h2>
      <ul className="flex flex-col divide-y divide-line">{children}</ul>
    </section>
  );
}

function Row({ r, children }: { r: FriendRow; children: ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 py-1">
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sunken font-display text-base text-plum-800">{r.nickname.slice(0, 1).toUpperCase()}</span>
      <span className="min-w-0 flex-1 truncate font-bold">{r.nickname}</span>
      {children}
    </li>
  );
}

export default function FriendsPage() {
  const { ready, profile } = useAccount();
  const { sb, rows, error, reload } = useFriendList();
  const [toast, show] = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  if (!ready) return null;

  async function act<T>(p: Promise<Result<T>>, ok: (d: T) => string, ctx: 'code' | 'request' = 'request') {
    setBusy(true);
    const r = await p;
    setBusy(false);
    show(r.ok ? ok(r.data) : friendErrorText(r.error, ctx));
    setConfirming(null);
    await reload();
    return r.ok;
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await act(requestFriend(sb, code), (d) => (d === 'accepted' ? '친구가 됐어요' : '요청을 보냈어요'), 'code')) setCode('');
  }
  async function copy() {
    try { await navigator.clipboard.writeText(profile!.friendCode); show('친구 코드를 복사했어요'); }
    catch { show('복사하지 못했어요. 코드를 길게 눌러 복사해 주세요'); }
  }

  const of = (s: FriendRow['state']) => rows?.filter((r) => r.state === s) ?? [];
  const incoming = of('incoming'), outgoing = of('outgoing'), friends = of('friend');

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col gap-3 px-4 pb-24">
        <h1 className="my-2 font-display text-title">친구</h1>
        <LoginBanner>로그인하면 친구를 추가할 수 있어요</LoginBanner>
        {profile && (
          <>
            <section className="flex items-center justify-between gap-3 rounded-xl bg-surface p-4 shadow-card">
              <div>
                <h2 className="text-caption font-bold text-brand-strong">내 친구 코드</h2>
                <p className="font-num text-[22px] font-black tracking-wider">{profile.friendCode}</p>
              </div>
              <button type="button" onClick={copy} className={btn.sm}><Icon name="copy" size={18} />복사</button>
            </section>

            <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl bg-surface p-4 shadow-card">
              <label htmlFor="code" className="text-caption font-bold text-brand-strong">친구 코드로 추가</label>
              <div className="flex gap-2">
                <input id="code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                  placeholder="6자리 코드" className="h-11 min-w-0 flex-1 rounded-md bg-sunken px-3 font-num text-base tracking-wider uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:text-muted" />
                <button type="submit" className={btn.sm} disabled={busy || code.trim().length !== 6}>요청</button>
              </div>
            </form>

            {error && !rows && (
              <div role="alert" className="flex items-center justify-between gap-2 rounded-lg bg-danger-soft px-4 py-2 text-sm text-danger">
                <span>{FRIEND_ERROR_TEXT[error]}</span>
                <button type="button" onClick={() => void reload()} className="inline-flex h-11 items-center px-2 font-bold underline underline-offset-4">다시 시도</button>
              </div>
            )}

            {incoming.length > 0 && (
              <Section title={`받은 요청 ${incoming.length}`}>
                {incoming.map((r) => (
                  <Row key={r.id} r={r}>
                    <button type="button" disabled={busy} className={`${small} text-muted active:bg-sunken`}
                      onClick={() => act(respondFriend(sb, r.id, false), () => '요청을 거절했어요')}>거절</button>
                    <button type="button" disabled={busy} className={btn.sm}
                      onClick={() => act(respondFriend(sb, r.id, true), () => '친구가 됐어요')}>수락</button>
                  </Row>
                ))}
              </Section>
            )}

            {outgoing.length > 0 && (
              <Section title="보낸 요청">
                {outgoing.map((r) => (
                  <Row key={r.id} r={r}>
                    <span className="text-caption text-muted">기다리는 중</span>
                    <button type="button" disabled={busy} className={`${small} text-plum-800 active:bg-sunken`}
                      onClick={() => act(cancelRequest(sb, r.id), () => '요청을 취소했어요')}>취소</button>
                  </Row>
                ))}
              </Section>
            )}

            {rows && (
              <Section title={`친구 ${friends.length}`}>
                {friends.length === 0 && <li className="py-3 text-sm text-muted">아직 친구가 없어요. 친구에게 내 코드를 알려 주세요.</li>}
                {friends.map((r) => (
                  <Row key={r.id} r={r}>
                    <span className="text-sm text-muted"><span className="font-num">{(r.points ?? 0).toLocaleString('ko-KR')}</span>점</span>
                    {confirming === r.id ? (
                      <>
                        <button type="button" className={`${small} text-muted active:bg-sunken`} onClick={() => setConfirming(null)}>그대로</button>
                        <button type="button" disabled={busy} className={`${small} bg-danger-soft text-danger`}
                          onClick={() => act(removeFriend(sb, r.id), () => `${r.nickname} 님과 친구를 끊었어요`)}>끊기</button>
                      </>
                    ) : (
                      <button type="button" aria-label={`${r.nickname} 님과 친구 끊기`} className={`${small} text-muted active:bg-sunken`} onClick={() => setConfirming(r.id)}>끊기</button>
                    )}
                  </Row>
                ))}
              </Section>
            )}
          </>
        )}
      </main>
      <TabBar active="/friends" incoming={rows ? incoming.length : undefined} />
      {toast}
    </>
  );
}
