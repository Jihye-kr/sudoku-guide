import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { confirmRedirect } from '@/lib/auth-rules';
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
  const code = searchParams.get('code');
  const errorCode = searchParams.get('error_code') ?? searchParams.get('error');
  let outcome: 'ok' | 'failed' | 'none' = 'none';

  if (!errorCode && (code || (tokenHash && type))) {
    const sb = await createClient();
    const { error } = code
      ? await sb.auth.exchangeCodeForSession(code)
      : await sb.auth.verifyOtp({ type: type!, token_hash: tokenHash! });
    outcome = error ? 'failed' : 'ok';
  }
  return go(confirmRedirect({ tokenHash, type, code, errorCode, next }, outcome));
}
