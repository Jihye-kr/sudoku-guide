import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/auth-rules';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  // next start/dev는 nextUrl.origin을 localhost로 만들 수 있어, 요청 헤더의 호스트를 쓴다(쿠키 도메인이 같아야 한다)
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host;
  const origin = `${req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '')}://${host}`;
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = searchParams.get('next');
  const go = (path: string) => NextResponse.redirect(new URL(path, origin));
  const recovery = type === 'recovery';

  if (tokenHash && type) {
    const sb = await createClient();
    const { error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      if (recovery) return go('/reset-password');
      // 열린 리다이렉트 방지: 같은 사이트 안 경로만 허용
      // 메일 링크(SiteURL 기반)에는 next가 없으므로 가입 확인은 로그인 화면의 "확인 완료"로 보낸다
      return go(safeNext(next, type === 'email' || type === 'signup' ? '/login?confirmed=1' : '/'));
    }
  }
  return go(recovery ? '/reset-password?error=expired' : '/login?error=link_expired');
}
