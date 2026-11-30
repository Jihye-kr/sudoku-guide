'use client';

import Link from '@/components/link';
import { useState } from 'react';
import { signUp } from '@/app/auth/actions';
import { ResendButton } from '@/components/resend';
import { BackBar, btn, Field, Icon } from '@/components/ui';
import { AUTH_MESSAGES, nicknameError, passwordError, type AuthErrorKey } from '@/lib/auth-rules';
import { createClient } from '@/lib/supabase/client';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Nick = 'idle' | 'checking' | 'ok' | 'taken';

export default function SignUp() {
  const [v, setV] = useState({ email: '', nickname: '', password: '' });
  const [touched, setTouched] = useState({ email: false, nickname: false, password: false });
  const [nick, setNick] = useState<Nick>('idle');
  const [fail, setFail] = useState<AuthErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((s) => ({ ...s, [k]: e.target.value }));
    setFail(null);
    if (k === 'nickname') setNick('idle');
  };
  const blur = (k: keyof typeof v) => () => setTouched((s) => ({ ...s, [k]: true }));

  const emailErr = !EMAIL_RE.test(v.email) ? '이메일 주소를 확인해 주세요' : null;
  const nickFmt = nicknameError(v.nickname);
  const pwErr = passwordError(v.password);

  async function checkNickname() {
    blur('nickname')();
    if (nicknameError(v.nickname)) return;
    setNick('checking');
    const mine = v.nickname;
    const { data, error } = await createClient().rpc('nickname_available', { p_nickname: mine });
    // 입력이 그새 바뀌었으면 결과를 버린다
    setNick((cur) => (cur === 'checking' ? (error ? 'idle' : data ? 'ok' : 'taken') : cur));
  }

  const ready = !emailErr && !nickFmt && !pwErr && nick !== 'taken' && nick !== 'checking' && !busy;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    const form = e.currentTarget;
    let r: Awaited<ReturnType<typeof signUp>>;
    try { r = await signUp(new FormData(form)); } catch { r = { ok: false, error: 'unknown' }; }
    setBusy(false);
    if (r.ok) { setSent(true); return; }
    setFail(r.error);
    if (r.error === 'nickname_taken') setNick('taken');
    // 스크린 리더가 오류를 읽도록 문제의 입력칸으로 포커스를 옮긴다
    const target = r.error === 'email_taken' ? 'email' : r.error === 'nickname_taken' ? 'nickname' : r.error === 'weak_password' ? 'password' : null;
    if (target) setTimeout(() => form.querySelector<HTMLInputElement>(`#${target}`)?.focus(), 0);
    else setTimeout(() => form.querySelector<HTMLElement>('[role=alert]')?.focus(), 0);
  }

  if (sent) {
    return (
      <>
        <BackBar href="/" />
        <main className="flex flex-1 flex-col items-center gap-4 px-6 pt-10 pb-10 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-sunken text-brand-strong"><Icon name="mail" size={32} /></span>
          <h1 className="font-display text-title">확인 메일을 보냈어요</h1>
          <p className="text-sm leading-relaxed">
            <b className="break-all">{v.email}</b>
            <br />메일의 링크를 누르면 가입이 끝나요.
            <br /><span className="text-muted">메일이 안 보이면 스팸함도 확인해 주세요.</span>
          </p>
          <div className="mt-2 flex w-full flex-col gap-2"><ResendButton email={v.email} startCooling /></div>
        </main>
      </>
    );
  }

  const nickMsg = nickFmt && touched.nickname ? nickFmt
    : nick === 'taken' ? AUTH_MESSAGES.nickname_taken
    : nick === 'ok' ? '쓸 수 있는 닉네임이에요 · 친구에게 이 이름으로 보여요' : null;
  const nickTone = (nickFmt && touched.nickname) || nick === 'taken' ? 'err' : nick === 'ok' ? 'ok' : undefined;

  return (
    <>
      <BackBar href="/" />
      <main className="flex flex-1 flex-col gap-5 px-5 pb-10">
        <h1 className="font-display text-title">가입하기</h1>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Field label="이메일" id="email" name="email" type="email" autoComplete="email" inputMode="email" value={v.email}
            onChange={set('email')} onBlur={blur('email')}
            msg={fail === 'email_taken' ? AUTH_MESSAGES.email_taken : touched.email ? emailErr : null}
            tone={fail === 'email_taken' || (touched.email && emailErr) ? 'err' : undefined} />
          {fail === 'email_taken' && <Link href="/login" className="-mt-2 text-sm font-bold text-brand-strong underline">로그인하러 가기</Link>}
          <Field label="닉네임" id="nickname" name="nickname" autoComplete="nickname" maxLength={10} value={v.nickname}
            onChange={set('nickname')} onBlur={checkNickname} msg={nickMsg} tone={nickTone} />
          <Field label="비밀번호" id="password" name="password" type="password" autoComplete="new-password" value={v.password}
            onChange={set('password')} onBlur={blur('password')}
            msg={touched.password && pwErr ? pwErr : '8자 이상, 영문과 숫자를 섞어 주세요'}
            tone={touched.password && pwErr ? 'err' : undefined} />
          {fail && fail !== 'email_taken' && fail !== 'nickname_taken' && (
            <p role="alert" tabIndex={-1} className="anim-in rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">{AUTH_MESSAGES[fail]}</p>
          )}
          <button type="submit" className={btn.primary} disabled={!ready}>{busy ? '보내는 중…' : '가입하기'}</button>
        </form>
        <p className="text-center text-sm text-muted">이미 계정이 있나요? <Link href="/login" className="inline-flex h-11 items-center font-bold text-brand-strong">로그인</Link></p>
      </main>
    </>
  );
}
