'use client';

import Link from '@/components/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { updatePassword } from '@/app/auth/actions';
import { useAccount } from '@/components/account';
import { BackBar, btn, Field } from '@/components/ui';
import { AUTH_MESSAGES, passwordError, type AuthErrorKey } from '@/lib/auth-rules';

function ResetForm() {
  const expired = useSearchParams().get('error') === 'expired';
  const router = useRouter();
  const { refresh } = useAccount();
  const [pw, setPw] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<AuthErrorKey | null>(null);
  const err = passwordError(pw);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (err) return;
    setBusy(true); setFail(null);
    try {
      const r = await updatePassword(new FormData(e.currentTarget));
      if (!r.ok) { setBusy(false); setFail(r.error); return; }
      await refresh();
      router.replace('/');
    } catch { setBusy(false); setFail('unknown'); }
  }

  if (expired) {
    return (
      <main className="flex flex-1 flex-col gap-5 px-5 pb-10">
        <h1 className="font-display text-title">링크가 만료됐어요</h1>
        <p className="text-sm text-muted">비밀번호 재설정 링크는 1시간 동안만 쓸 수 있어요. 메일을 다시 받아 주세요.</p>
        <Link href="/forgot-password" className={btn.primary}>메일 다시 받기</Link>
      </main>
    );
  }
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pb-10">
      <h1 className="font-display text-title">새 비밀번호</h1>
      {fail && <p role="alert" className="anim-in rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">{AUTH_MESSAGES[fail]}</p>}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="새 비밀번호" id="password" name="password" type="password" autoComplete="new-password" value={pw}
          onChange={(e) => setPw(e.target.value)} onBlur={() => setTouched(true)}
          msg={touched && err ? err : '8자 이상, 영문과 숫자를 섞어 주세요'} tone={touched && err ? 'err' : undefined} />
        <button type="submit" className={btn.primary} disabled={!!err || busy}>{busy ? '바꾸는 중…' : '비밀번호 바꾸기'}</button>
      </form>
    </main>
  );
}

export default function Reset() {
  return (
    <>
      <BackBar href="/login" />
      <Suspense><ResetForm /></Suspense>
    </>
  );
}
