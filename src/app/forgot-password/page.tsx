'use client';

import { useState } from 'react';
import { requestReset } from '@/app/auth/actions';
import { AUTH_MESSAGES, type AuthErrorKey } from '@/lib/auth-rules';
import { BackBar, btn, Field } from '@/components/ui';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [fail, setFail] = useState<AuthErrorKey | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setFail(null);
    try {
      const r = await requestReset(email);
      if (r.ok) setDone(true); else setFail(r.error);
    } catch { setFail('unknown'); }
    setBusy(false);
  }

  return (
    <>
      <BackBar href="/login" />
      <main className="flex flex-1 flex-col gap-5 px-5 pb-10">
        <h1 className="font-display text-title">비밀번호 찾기</h1>
        <p className="text-sm text-muted">가입한 이메일을 적으면 비밀번호를 다시 정할 링크를 보내 드려요.</p>
        {done && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm text-success">메일을 보냈어요. 링크는 1시간 동안 쓸 수 있어요.</p>}
        {fail && <p role="alert" className="anim-in rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">{AUTH_MESSAGES[fail]}</p>}
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="이메일" id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" className={btn.primary} disabled={busy || !email}>{busy ? '보내는 중…' : '재설정 메일 받기'}</button>
        </form>
      </main>
    </>
  );
}
