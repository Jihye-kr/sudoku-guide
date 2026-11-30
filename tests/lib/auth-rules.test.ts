import { expect, test } from 'vitest';
import { authErrorKey, nicknameError, passwordError, safeNext } from '@/lib/auth-rules';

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
