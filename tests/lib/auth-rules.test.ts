import { expect, test } from 'vitest';
import { authErrorKey, confirmRedirect, nicknameError, passwordError, safeNext } from '@/lib/auth-rules';

test('닉네임 규칙', () => {
  expect(nicknameError('지혜')).toBeNull(); expect(nicknameError('ab12')).toBeNull();
  for (const bad of ['지', '열한글자닉네임입니다요', 'ji hye', '지혜!']) expect(nicknameError(bad)).not.toBeNull();
});
test('비밀번호 규칙', () => {
  expect(passwordError('abcd1234')).toBeNull();
  for (const bad of ['abc123', 'abcdefgh', '12345678']) expect(passwordError(bad)).not.toBeNull();
});
test('Supabase 오류 → 문구 키', () => {
  expect(authErrorKey({ code: 'invalid_credentials' })).toBe('invalid_credentials');
  expect(authErrorKey({ code: 'email_not_confirmed' })).toBe('email_not_confirmed');
  expect(authErrorKey({ code: 'over_email_send_rate_limit' })).toBe('rate_limited');
  expect(authErrorKey({ message: 'Database error saving new user' })).toBe('nickname_taken');
  expect(authErrorKey({ code: 'otp_expired' })).toBe('link_expired');
  expect(authErrorKey({ message: '??' })).toBe('unknown');
});
test('safeNext: 같은 사이트 경로만', () => {
  expect(safeNext('/me')).toBe('/me');
  expect(safeNext('/login?confirmed=1')).toBe('/login?confirmed=1');
  for (const bad of ['//evil.com', '/\\evil.com', '/\t/evil.com', '/\n/evil.com', 'https://evil.com', '%2F%2Fevil.com', null]) expect(safeNext(bad)).toBe('/');
  expect(safeNext(null, '/x')).toBe('/x');
});
test('safeNext: 점 경로로 //host가 되는 주소', () => {
  for (const bad of ['/.//evil.com', '/..//evil.com', '/a/..//evil.com']) expect(safeNext(bad)).toBe('/');
  expect(safeNext('/a/../me')).toBe('/me');
});

const P = { tokenHash: null, type: null, code: null, errorCode: null, next: null };
test('confirmRedirect: 메일 링크 분기', () => {
  const c = { ...P, code: 'abc' };
  expect(confirmRedirect({ ...c, next: '/login?confirmed=1' }, 'ok')).toBe('/login?confirmed=1');
  expect(confirmRedirect({ ...c, type: 'recovery' }, 'ok')).toBe('/reset-password');
  expect(confirmRedirect(c, 'failed')).toBe('/login?confirmed=1');
  expect(confirmRedirect({ ...c, type: 'recovery' }, 'failed')).toBe('/reset-password?error=expired');
  expect(confirmRedirect({ ...P, errorCode: 'otp_expired' }, 'none')).toBe('/login?error=link_expired');
  expect(confirmRedirect({ ...P, errorCode: 'otp_expired', type: 'recovery' }, 'none')).toBe('/reset-password?error=expired');
  const t = { ...P, tokenHash: 'h', type: 'email' };
  expect(confirmRedirect(t, 'ok')).toBe('/login?confirmed=1');
  expect(confirmRedirect({ ...t, type: 'magiclink' }, 'ok')).toBe('/');
  expect(confirmRedirect(t, 'failed')).toBe('/login?error=link_expired');
  expect(confirmRedirect(P, 'none')).toBe('/login?error=link_expired');
  expect(confirmRedirect({ ...c, next: '//evil.com' }, 'ok')).toBe('/login?confirmed=1');
});
