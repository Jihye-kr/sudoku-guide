'use server';

import { headers } from 'next/headers';
import { authErrorKey, nicknameError, passwordError, type AuthErrorKey } from '@/lib/auth-rules';
import { createClient } from '@/lib/supabase/server';

type Result = { ok: true } | { ok: false; error: AuthErrorKey };
const OK: Result = { ok: true };
const fail = (error: AuthErrorKey): Result => ({ ok: false, error });
const str = (f: FormData, k: string) => String(f.get(k) ?? '');

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (host) return `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')}://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL ?? '';
}

export async function signUp(form: FormData): Promise<Result> {
  const email = str(form, 'email').trim();
  const password = str(form, 'password');
  const nickname = str(form, 'nickname').trim();
  // 서버에서도 형식을 다시 확인한다(클라이언트 검사는 우회할 수 있다)
  if (nicknameError(nickname)) return fail('nickname_taken');
  if (passwordError(password)) return fail('weak_password');
  const sb = await createClient();
  const { data, error } = await sb.auth.signUp({
    email, password,
    options: { data: { nickname }, emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent('/login?confirmed=1')}` },
  });
  if (error) return fail(authErrorKey(error));
  // 이미 가입된 이메일은 오류 없이 identities가 빈 배열로 온다
  if (data.user && data.user.identities?.length === 0) return fail('email_taken');
  return OK;
}

export async function signIn(form: FormData): Promise<Result> {
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email: str(form, 'email').trim(), password: str(form, 'password') });
  return error ? fail(authErrorKey(error)) : OK;
}

export async function signOut(): Promise<Result> {
  const sb = await createClient();
  const { error } = await sb.auth.signOut({ scope: 'local' });
  return error ? fail(authErrorKey(error)) : OK;
}

export async function resendConfirm(email: string): Promise<Result> {
  const sb = await createClient();
  const { error } = await sb.auth.resend({
    type: 'signup', email: email.trim(),
    options: { emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent('/login?confirmed=1')}` },
  });
  return error ? fail(authErrorKey(error)) : OK;
}

// 가입 여부를 드러내지 않도록 항상 성공으로 돌려준다
export async function requestReset(email: string): Promise<Result> {
  // 속도 제한 오류는 가입된 이메일에만 나오므로 알리지 않는다. 어떤 경우에도 같은 성공을 돌려준다.
  try {
    const sb = await createClient();
    await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${await origin()}/auth/confirm?type=recovery` });
  } catch { /* 무시 */ }
  return OK;
}

export async function updatePassword(form: FormData): Promise<Result> {
  const password = str(form, 'password');
  if (passwordError(password)) return fail('weak_password');
  const sb = await createClient();
  const { error } = await sb.auth.updateUser({ password });
  return error ? fail(authErrorKey(error)) : OK;
}
