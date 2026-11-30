'use client';

import Link from '@/components/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { signIn } from '@/app/auth/actions';
import { useAccount } from '@/components/account';
import { ResendButton } from '@/components/resend';
import { BackBar, btn, Field } from '@/components/ui';
import { AUTH_MESSAGES, safeNext, type AuthErrorKey } from '@/lib/auth-rules';

function LoginForm() {
  const q = useSearchParams();
  const router = useRouter();
  const { refresh } = useAccount();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [fail, setFail] = useState<AuthErrorKey | null>(q.get('error') === 'link_expired' ? 'link_expired' : null);
  const [busy, setBusy] = useState(false);
  const next = q.get('next');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setFail(null);
    try {
      const r = await signIn(new FormData(e.currentTarget));
      if (!r.ok) { setBusy(false); setFail(r.error); return; }
      await refresh();
      router.replace(safeNext(next));
    } catch { setBusy(false); setFail('unknown'); }
  }

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pb-10">
      <h1 className="font-display text-title">로그인</h1>
      {q.get('confirmed') === '1' && !fail && (
        <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm text-success">메일 확인 완료! 이제 로그인할 수 있어요.</p>
      )}
      {fail && (
        <div role="alert" className="anim-in flex flex-col gap-3 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
          <span>{AUTH_MESSAGES[fail]}</span>
          {fail === 'email_not_confirmed' && <div className="flex flex-col gap-2 text-plum-800"><ResendButton email={email} /></div>}
        </div>
      )}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="이메일" id="email" name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="비밀번호" id="password" name="password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button type="submit" className={btn.primary} disabled={busy || !email || !pw}>{busy ? '확인 중…' : '로그인'}</button>
      </form>
      <div className="flex flex-col items-center text-sm text-muted">
        <Link href="/forgot-password" className="inline-flex h-11 items-center font-bold text-brand-strong">비밀번호를 잊었어요</Link>
        <span>처음이에요? <Link href="/signup" className="inline-flex h-11 items-center font-bold text-brand-strong">가입하기</Link></span>
      </div>
    </main>
  );
}

export default function Login() {
  return (
    <>
      <BackBar href="/" />
      <Suspense><LoginForm /></Suspense>
    </>
  );
}
