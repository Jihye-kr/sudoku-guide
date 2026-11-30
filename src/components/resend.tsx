'use client';

import { useEffect, useState } from 'react';
import { resendConfirm } from '@/app/auth/actions';
import { AUTH_MESSAGES } from '@/lib/auth-rules';
import { btn } from '@/components/ui';

// 다시 보내기 버튼. 60초 대기는 화면에서만 센다(서버는 속도 제한으로 막는다).
export function ResendButton({ email, startCooling = false }: { email: string; startCooling?: boolean }) {
  const [left, setLeft] = useState(startCooling ? 60 : 0);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  async function send() {
    setLeft(60); setMsg('');
    try {
      const r = await resendConfirm(email);
      setMsg(r.ok ? '메일을 다시 보냈어요' : AUTH_MESSAGES[r.error]);
      if (!r.ok) setLeft(0);
    } catch { setMsg(AUTH_MESSAGES.unknown); setLeft(0); }
  }
  return (
    <>
      <button type="button" className={btn.line} disabled={left > 0} onClick={send}>
        {left > 0 ? `메일 다시 보내기 (${left}초 후 가능)` : '메일 다시 보내기'}
      </button>
      <p aria-live="polite" className="text-center text-caption text-muted">{msg}</p>
    </>
  );
}
