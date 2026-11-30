import type { SupabaseClient } from '@supabase/supabase-js';

export type Result<T, E extends string> = { ok: true; data: T } | { ok: false; error: E | 'not_signed_in' | 'network' };

// DB 함수 호출. 알려진 오류 코드(known)는 그대로, 세션이 죽었으면 not_signed_in, 나머지·예외는 network.
// 42501은 세션이 죽어 anon으로 나간 경우, PGRST301은 만료된 JWT (account.ts와 같은 규칙)
export async function call<T, E extends string>(sb: SupabaseClient, fn: string, known: readonly E[], args?: object): Promise<Result<T, E>> {
  try {
    const { data, error } = await sb.rpc(fn, args);
    if (!error) return { ok: true, data: data as T };
    if (error.code === '42501' || error.code === 'PGRST301') return { ok: false, error: 'not_signed_in' };
    return { ok: false, error: (known as readonly string[]).includes(error.message) ? (error.message as E) : 'network' };
  } catch {
    return { ok: false, error: 'network' };
  }
}
