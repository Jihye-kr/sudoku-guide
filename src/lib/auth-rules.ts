export function nicknameError(s: string): string | null {
  return /^[가-힣A-Za-z0-9]{2,10}$/.test(s) ? null : '2~10자, 한글·영문·숫자만 쓸 수 있어요';
}

export function passwordError(s: string): string | null {
  return s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s) ? null : '8자 이상, 영문과 숫자를 섞어 주세요';
}

export type AuthErrorKey = 'email_taken' | 'nickname_taken' | 'invalid_credentials' | 'email_not_confirmed' | 'weak_password' | 'rate_limited' | 'link_expired' | 'unknown';

export function authErrorKey(e: { code?: string; message?: string; status?: number }): AuthErrorKey {
  switch (e.code) {
    case 'invalid_credentials': return 'invalid_credentials';
    case 'email_not_confirmed': return 'email_not_confirmed';
    case 'user_already_exists': case 'email_exists': return 'email_taken';
    case 'weak_password': return 'weak_password';
    case 'over_email_send_rate_limit': case 'over_request_rate_limit': return 'rate_limited';
    case 'otp_expired': return 'link_expired';
  }
  if (e.status === 429) return 'rate_limited';
  // 가입 트리거의 닉네임 문제(중복 등)는 Auth에 이 일반 문구로만 전달된다
  if (e.message?.includes('Database error saving new user')) return 'nickname_taken';
  return 'unknown';
}

export const AUTH_MESSAGES: Record<AuthErrorKey, string> = {
  email_taken: '이미 가입된 이메일이에요.',
  nickname_taken: '이미 쓰는 닉네임이에요',
  invalid_credentials: '이메일 또는 비밀번호가 맞지 않아요',
  email_not_confirmed: '아직 메일 확인을 안 했어요.',
  weak_password: '8자 이상, 영문과 숫자를 섞어 주세요',
  rate_limited: '잠시 후 다시 시도해 주세요',
  link_expired: '링크가 만료됐어요',
  unknown: '문제가 생겼어요. 잠시 후 다시 시도해 주세요',
};

// 이동 주소는 같은 사이트 안 경로만 허용한다(탭·줄바꿈은 URL 파서가 지워 //host로 바뀌므로 거른다)
export function safeNext(next: string | null, fallback = '/'): string {
  if (!next || !next.startsWith('/') || /[\s\x00-\x1f\\]/.test(next)) return fallback;
  try {
    const u = new URL(next, 'http://x.invalid');
    const out = u.pathname + u.search + u.hash;
    // 점 경로(/.//host)가 접히면 //host가 되므로 거른다
    return u.origin === 'http://x.invalid' && !out.startsWith('//') ? out : fallback;
  } catch { return fallback; }
}

// 메일 링크(token_hash 또는 Supabase 기본 메일의 code/error_code) 확인 결과 → 이동 주소
export function confirmRedirect(
  p: { tokenHash: string | null; type: string | null; code: string | null; errorCode: string | null; next: string | null },
  outcome: 'ok' | 'failed' | 'none',
): string {
  const recovery = p.type === 'recovery';
  const expired = recovery ? '/reset-password?error=expired' : '/login?error=link_expired';
  if (p.errorCode) return expired;
  if (outcome === 'ok') {
    if (recovery) return '/reset-password';
    // 메일 링크에는 next가 없을 수 있어 가입 확인(code, email, signup)은 로그인 화면의 "확인 완료"로 보낸다
    return safeNext(p.next, !p.tokenHash || p.type === 'email' || p.type === 'signup' ? '/login?confirmed=1' : '/');
  }
  // code 교환 실패: Supabase가 이미 메일을 확인했으므로(다른 기기 등) 로그인으로 보낸다
  if (outcome === 'failed' && p.code && !recovery) return '/login?confirmed=1';
  return expired;
}
